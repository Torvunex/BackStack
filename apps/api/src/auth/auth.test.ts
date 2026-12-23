import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";
import { sessions } from "../db/schema.js";
import { createSession, deleteExpiredSessions } from "./service.js";

const app = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 1000 });
const creds = { email: "a@x.com", password: "correct-horse-battery", displayName: "Ann", timezone: "Asia/Dhaka" };
const cookieOf = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;

afterAll(async () => {
  await pool.end();
});

describe("auth", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });

  it("registers then /me returns the user", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send(creds);
    expect(reg.status).toBe(201);
    expect(reg.headers["set-cookie"]![0]).toMatch(/bs_session=.*HttpOnly.*SameSite=Lax/i);
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookieOf(reg));
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ email: "a@x.com", displayName: "Ann", timezone: "Asia/Dhaka" });
    expect(me.body.user.xp).toBeUndefined();
    expect(me.body.user.passwordHash).toBeUndefined();
  });

  it("rejects a duplicate email in a different case with 409", async () => {
    await request(app).post("/api/v1/auth/register").send(creds);
    const res = await request(app).post("/api/v1/auth/register").send({ ...creds, email: "A@X.COM" });
    expect(res.status).toBe(409);
  });

  it("returns 400 for passwords under 10 or over 128 characters", async () => {
    for (const password of ["short", "x".repeat(129)]) {
      const res = await request(app).post("/api/v1/auth/register").send({ ...creds, password });
      expect(res.status).toBe(400);
    }
  });

  it("returns the same generic 401 for a wrong password and an unknown email", async () => {
    await request(app).post("/api/v1/auth/register").send(creds);
    const wrong = await request(app).post("/api/v1/auth/login").send({ email: "a@x.com", password: "wrong-password-1" });
    const unknown = await request(app).post("/api/v1/auth/login").send({ email: "n@x.com", password: "wrong-password-1" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it("logs in with correct credentials", async () => {
    await request(app).post("/api/v1/auth/register").send(creds);
    const res = await request(app).post("/api/v1/auth/login").send({ email: "A@x.com", password: creds.password });
    expect(res.status).toBe(200);
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookieOf(res));
    expect(me.status).toBe(200);
  });

  it("logout invalidates the old cookie", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send(creds);
    const cookie = cookieOf(reg);
    expect((await request(app).post("/api/v1/auth/logout").set("Cookie", cookie)).status).toBe(204);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", cookie)).status).toBe(401);
  });

  it("returns 401 for an expired session", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send(creds);
    await db.update(sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", cookieOf(reg))).status).toBe(401);
  });

  it("cleanup deletes expired sessions and keeps live ones", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send(creds);
    const live = cookieOf(reg);
    const userId = reg.body.user.id as string;
    await createSession(db, userId, -1); // expired a day ago
    await createSession(db, userId, -30);

    expect(await deleteExpiredSessions(db)).toBe(2);
    expect(await db.select().from(sessions)).toHaveLength(1);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", live)).status).toBe(200);
    expect(await deleteExpiredSessions(db)).toBe(0);
  });

  it("returns 401 with no cookie, and never stores the raw token", async () => {
    expect((await request(app).get("/api/v1/auth/me")).status).toBe(401);
    const reg = await request(app).post("/api/v1/auth/register").send(creds);
    const raw = cookieOf(reg).split("=")[1]!;
    const rows = await db.select().from(sessions).where(eq(sessions.tokenHash, raw));
    expect(rows).toHaveLength(0);
  });

  it("rate limits repeated login attempts per IP", async () => {
    const limited = createApp({ pingDb: async () => "now", db, loginLimit: 3 });
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      statuses.push((await request(limited).post("/api/v1/auth/login").send({ email: "n@x.com", password: "wrong-password-1" })).status);
    }
    expect(statuses.slice(0, 3)).toEqual([401, 401, 401]);
    expect(statuses[4]).toBe(429);
  });
  it("rate limits failed logins per account, whatever the IP", async () => {
    const secret = "k".repeat(40);
    const limited = createApp({ pingDb: async () => "now", db, loginLimit: 1000, loginAccountLimit: 3, proxySecret: secret });
    const attempt = (ip: string, email = "n@x.com") =>
      request(limited)
        .post("/api/v1/auth/login")
        .set({ "x-proxy-secret": secret, "x-client-ip": ip })
        .send({ email, password: "wrong-password-1" });
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) statuses.push((await attempt(`203.0.113.${i + 1}`)).status);
    expect(statuses).toEqual([401, 401, 401, 429]);
    // The same address in other letter case is the same account.
    expect((await attempt("203.0.113.9", " N@X.com")).status).toBe(429);
    // Another account is unaffected.
    expect((await attempt("203.0.113.9", "other@x.com")).status).toBe(401);
  });
  it("does not count successful logins towards the per-account limit", async () => {
    const limited = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 1000, loginAccountLimit: 2 });
    await request(limited).post("/api/v1/auth/register").send(creds);
    for (let i = 0; i < 3; i++) {
      const res = await request(limited).post("/api/v1/auth/login").send({ email: creds.email, password: creds.password });
      expect(res.status).toBe(200);
    }
  });
  it("reports which address the rate limits use, including on 429s", async () => {
    const secret = "k".repeat(40);
    const proxied = createApp({ pingDb: async () => "now", db, loginLimit: 1, registerLimit: 1000, proxySecret: secret });
    const login = (headers: Record<string, string>) =>
      request(proxied).post("/api/v1/auth/login").set(headers).send({ email: "n@x.com", password: "wrong-password-1" });

    const viaProxy = await login({ "x-proxy-secret": secret, "x-client-ip": "203.0.113.5" });
    expect(viaProxy.headers["x-ratelimit-source"]).toBe("visitor");
    const limited = await login({ "x-proxy-secret": secret, "x-client-ip": "203.0.113.5" });
    expect(limited.status).toBe(429);
    expect(limited.headers["x-ratelimit-source"]).toBe("visitor");

    const forged = await login({ "x-proxy-secret": "guess", "x-client-ip": "203.0.113.6" });
    expect(forged.headers["x-ratelimit-source"]).toBe("connection");

    const reg = await request(proxied).post("/api/v1/auth/register").send(creds);
    expect(reg.headers["x-ratelimit-source"]).toBe("connection");
  });

  it("rate limits repeated sign-ups per IP", async () => {
    const limited = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 2 });
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) {
      statuses.push((await request(limited).post("/api/v1/auth/register").send({ ...creds, email: `r${i}@x.com` })).status);
    }
    expect(statuses).toEqual([201, 201, 429]);
  });
  it("saves language and theme preferences, and rejects unknown values", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send(creds);
    const cookie = cookieOf(reg);
    const ok = await request(app).patch("/api/v1/auth/preferences").set("Cookie", cookie).send({ language: "en", theme: "dark" });
    expect(ok.status).toBe(200);
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie);
    expect(me.body.user).toMatchObject({ language: "en", theme: "dark" });
    const bad = await request(app).patch("/api/v1/auth/preferences").set("Cookie", cookie).send({ language: "bn" });
    expect(bad.status).toBe(400);
    expect((await request(app).patch("/api/v1/auth/preferences").send({ theme: "dark" })).status).toBe(401);
  });
});

describe("account deletion", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });
  const del = (cookie: string | undefined, password: unknown, a = app) => {
    const r = request(a).post("/api/v1/auth/delete");
    return (cookie ? r.set("Cookie", cookie) : r).send({ password });
  };

  it("deletes the account and everything that belongs to it, and clears the cookie", async () => {
    const cookie = cookieOf(await request(app).post("/api/v1/auth/register").send(creds));
    await request(app).put("/api/v1/tracks/me").set("Cookie", cookie).send({ track: "node" });
    const res = await del(cookie, creds.password);
    expect(res.status).toBe(204);
    expect((res.headers["set-cookie"] as unknown as string[])[0]).toMatch(/^bs_session=;/);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", cookie)).status).toBe(401);
    for (const table of ["users", "sessions", "user_tracks"]) {
      expect((await pool.query(`select 1 from ${table}`)).rowCount).toBe(0);
    }
    // The email can be used again.
    expect((await request(app).post("/api/v1/auth/register").send(creds)).status).toBe(201);
  });

  it("refuses a wrong password and keeps the account", async () => {
    const cookie = cookieOf(await request(app).post("/api/v1/auth/register").send(creds));
    const res = await del(cookie, "not-my-password");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Wrong password" });
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", cookie)).status).toBe(200);
  });

  it("needs a session and a password", async () => {
    expect((await del(undefined, creds.password)).status).toBe(401);
    const cookie = cookieOf(await request(app).post("/api/v1/auth/register").send(creds));
    expect((await del(cookie, undefined)).status).toBe(400);
    expect((await del(cookie, "")).status).toBe(400);
  });

  it("only deletes the signed-in account", async () => {
    const a = cookieOf(await request(app).post("/api/v1/auth/register").send(creds));
    const b = cookieOf(await request(app).post("/api/v1/auth/register").send({ ...creds, email: "b@x.com" }));
    expect((await del(a, creds.password)).status).toBe(204);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", b)).status).toBe(200);
  });

  it("is rate limited like sign-in", async () => {
    const limited = createApp({ pingDb: async () => "now", db, loginLimit: 2, registerLimit: 1000 });
    const cookie = cookieOf(await request(limited).post("/api/v1/auth/register").send(creds));
    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) statuses.push((await del(cookie, "wrong-password-x", limited)).status);
    expect(statuses).toEqual([400, 400, 429]);
  });
});

describe("auth edge cases", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });
  const register = (body: object = creds) => request(app).post("/api/v1/auth/register").send(body);
  const login = (email: string, password = creds.password) => request(app).post("/api/v1/auth/login").send({ email, password });
  const me = (cookie: string) => request(app).get("/api/v1/auth/me").set("Cookie", cookie);

  it("signs in whatever the capitals or surrounding spaces in the email", async () => {
    await register({ ...creds, email: "Ann.Lee@Example.com" });
    for (const email of ["ann.lee@example.com", "ANN.LEE@EXAMPLE.COM", "  Ann.Lee@Example.com  "]) {
      expect((await login(email)).status).toBe(200);
    }
  });

  it("refuses bad sign-up input with 400 and stores nothing", async () => {
    const bad = [
      { ...creds, email: "not-an-email" },
      { ...creds, email: `${"a".repeat(250)}@x.com` },
      { ...creds, displayName: "   " },
      { ...creds, displayName: "x".repeat(61) },
      { ...creds, timezone: "Mars/Olympus" },
      { email: creds.email, password: creds.password },
      {},
    ];
    for (const body of bad) {
      const res = await register(body);
      expect(res.status, JSON.stringify(body).slice(0, 80)).toBe(400);
      expect(res.headers["set-cookie"]).toBeUndefined();
    }
    expect((await pool.query("select 1 from users")).rowCount).toBe(0);
  });

  it("refuses a made-up or altered session cookie", async () => {
    const cookie = cookieOf(await register());
    const token = cookie.split("=")[1]!;
    const altered = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");
    for (const value of ["bs_session=", "bs_session=nope", `bs_session=${altered}`, `bs_session=${"0".repeat(64)}`]) {
      expect((await me(value)).status).toBe(401);
    }
    expect((await me(cookie)).status).toBe(200);
  });

  it("signing out ends only that session, and works without one", async () => {
    await register();
    const phone = cookieOf(await login(creds.email));
    const laptop = cookieOf(await login(creds.email));
    expect((await request(app).post("/api/v1/auth/logout").set("Cookie", phone)).status).toBe(204);
    expect((await me(phone)).status).toBe(401);
    expect((await me(laptop)).status).toBe(200);
    expect((await request(app).post("/api/v1/auth/logout")).status).toBe(204);
  });

  it("never returns or stores the password itself", async () => {
    const reg = await register();
    const signedIn = await login(creds.email);
    for (const res of [reg, signedIn]) {
      expect(JSON.stringify(res.body)).not.toContain(creds.password);
      expect(res.body.user.passwordHash).toBeUndefined();
    }
    const { rows } = await pool.query("select password_hash from users");
    expect(rows[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(rows[0].password_hash).not.toContain(creds.password);
  });

  it("gives the session cookie a 30-day life", async () => {
    const reg = await register();
    const header = (reg.headers["set-cookie"] as unknown as string[])[0]!;
    const expires = Date.parse(header.match(/Expires=([^;]+)/i)![1]!);
    const days = (expires - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThanOrEqual(30);
    expect(header).toMatch(/Path=\//);
  });

  it("marks the session cookie Secure in production only", async () => {
    expect((await register()).headers["set-cookie"]![0]).not.toMatch(/Secure/i);
    vi.stubEnv("NODE_ENV", "production");
    try {
      const prod = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 1000 });
      const res = await request(prod).post("/api/v1/auth/login").send({ email: creds.email, password: creds.password });
      expect(res.status).toBe(200);
      expect(res.headers["set-cookie"]![0]).toMatch(/; Secure/i);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("preferences refuse any other field and leave the account as it was", async () => {
    const cookie = cookieOf(await register());
    for (const body of [{ email: "evil@x.com" }, { displayName: "Mallory" }, { theme: "dark", email: "evil@x.com" }, { theme: "neon" }]) {
      expect((await request(app).patch("/api/v1/auth/preferences").set("Cookie", cookie).send(body)).status).toBe(400);
    }
    expect((await me(cookie)).body.user).toMatchObject({ email: creds.email, displayName: creds.displayName, theme: "system" });
  });
});

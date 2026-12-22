import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { eq } from "drizzle-orm";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";
import { labDevices, passwordResets, users } from "../db/schema.js";
import { BrevoMailer, ConsoleMailer, pickMailer, resetEmail, type Mailer } from "./mailer.js";
import { deleteExpiredResets, hashToken } from "./service.js";

class CapturingMailer implements Mailer {
  sent: { to: string; link: string }[] = [];
  async sendPasswordReset(to: string, link: string) {
    this.sent.push({ to, link });
  }
}

const WEB = "http://web.test";
const creds = { email: "a@x.com", password: "correct-horse-battery", displayName: "Ann", timezone: "Asia/Dhaka" };
const NEW_PASSWORD = "new-staple-password";
const cookieOf = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
const tokenOf = (link: string) => new URL(link).searchParams.get("token")!;

let mailer: CapturingMailer;
let app: ReturnType<typeof createApp>;
const makeApp = (extra: Partial<Parameters<typeof createApp>[0]> = {}) =>
  createApp({ pingDb: async () => "now", db, webOrigin: WEB, loginLimit: 1000, registerLimit: 1000, forgotLimit: 1000, mailer, ...extra });

const register = async () => request(app).post("/api/v1/auth/register").send(creds);
const linkComputer = async () => {
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, creds.email));
  await db.insert(labDevices).values({ userId: u!.id, tokenHash: hashToken("device-token"), name: "laptop" });
};
const computers = async () => (await db.select().from(labDevices)).length;
const forgot = (email: string, a = app) => request(a).post("/api/v1/auth/password/forgot").send({ email });

describe("password reset and change", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
    mailer = new CapturingMailer();
    app = makeApp();
  });
  afterAll(async () => {
    await pool.end();
  });

  it("builds a reset email with the link, the expiry and an escaped HTML link", () => {
    const link = `${WEB}/reset-password?token=abc&x=<b>`;
    const mail = resetEmail(link);
    expect(mail.subject).toBeTruthy();
    expect(mail.text).toContain(link);
    expect(mail.text).toContain("30 minutes");
    expect(mail.text).toContain("If you didn't ask for this, ignore this email");
    expect(mail.html).not.toContain("<b>");
    expect(mail.html).toContain("&amp;x=&lt;b&gt;");
  });

  describe("Brevo mailer", () => {
    const LINK = "http://web.test/reset-password?token=abc";
    it("posts the reset email to Brevo's API with the key, sender and both bodies", async () => {
      const calls: { url: string; init: RequestInit }[] = [];
      const fake = async (url: string | URL | Request, init?: RequestInit) => (calls.push({ url: String(url), init: init! }), new Response("{}", { status: 201 }));
      await new BrevoMailer("key-123", "rafi@example.com", fake as typeof fetch).sendPasswordReset("ann@example.com", LINK);
      expect(calls).toHaveLength(1);
      expect(calls[0]!.url).toBe("https://api.brevo.com/v3/smtp/email");
      expect(calls[0]!.init.method).toBe("POST");
      expect((calls[0]!.init.headers as Record<string, string>)["api-key"]).toBe("key-123");
      const body = JSON.parse(String(calls[0]!.init.body));
      expect(body.sender).toEqual({ email: "rafi@example.com", name: "BackStack" });
      expect(body.to).toEqual([{ email: "ann@example.com" }]);
      expect(body.subject).toBe(resetEmail(LINK).subject);
      expect(body.htmlContent).toBe(resetEmail(LINK).html);
      expect(body.textContent).toBe(resetEmail(LINK).text);
    });
    it("throws on a refusal, naming only the status: never the link or Brevo's reply", async () => {
      const fake = async () => new Response(`{"message":"bad ${LINK}"}`, { status: 401 });
      const send = new BrevoMailer("k", "rafi@example.com", fake as typeof fetch).sendPasswordReset("ann@example.com", LINK);
      await expect(send).rejects.toThrow("Brevo answered 401");
      await expect(send).rejects.not.toThrow(/token=abc/);
    });
  });

  it("picks Brevo whenever EMAIL_API_KEY and EMAIL_FROM are both set, Render included", () => {
    const keys = { EMAIL_API_KEY: "k", EMAIL_FROM: "rafi@example.com" };
    expect(pickMailer({ ...keys, RENDER: "true", NODE_ENV: "production" })).toBeInstanceOf(BrevoMailer);
    expect(pickMailer({ ...keys, NODE_ENV: "development" })).toBeInstanceOf(BrevoMailer);
    // Half configured is not configured.
    expect(pickMailer({ EMAIL_API_KEY: "k", RENDER: "true" })).toBeNull();
    expect(pickMailer({ EMAIL_FROM: "rafi@example.com", RENDER: "true" })).toBeNull();
  });

  it("picks the console mailer only in development, test, or a plain local run", () => {
    expect(pickMailer({ NODE_ENV: "development" })).toBeInstanceOf(ConsoleMailer);
    expect(pickMailer({ NODE_ENV: "test" })).toBeInstanceOf(ConsoleMailer);
    expect(pickMailer({})).toBeInstanceOf(ConsoleMailer);
  });

  it("fails safe to no mailer in production, on Render, or with an unknown NODE_ENV", () => {
    expect(pickMailer({ NODE_ENV: "production" })).toBeNull();
    expect(pickMailer({ RENDER: "true" })).toBeNull();
    expect(pickMailer({ NODE_ENV: "development", RENDER: "true" })).toBeNull();
    expect(pickMailer({ NODE_ENV: "staging" })).toBeNull();
  });

  it("answers 202 when sending fails, logging the failure without the token", async () => {
    let link = "";
    const failing: Mailer = {
      async sendPasswordReset(_to, l) {
        link = l;
        throw new Error(`provider rejected ${l}`);
      },
    };
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await register();
      const res = await forgot("a@x.com", makeApp({ mailer: failing }));
      expect(res.status).toBe(202);
      await vi.waitFor(() => expect(errors).toHaveBeenCalled());
      const logged = errors.mock.calls.flat().join(" ");
      expect(logged).not.toContain(tokenOf(link));
    } finally {
      errors.mockRestore();
    }
  });

  it("reports reset as available when a mailer is configured", async () => {
    const res = await request(app).get("/api/v1/auth/password/status");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ resetAvailable: true });
  });

  it("returns 202 and sends nothing for an unknown email", async () => {
    const res = await forgot("nobody@x.com");
    expect(res.status).toBe(202);
    expect(res.body).toEqual({});
    expect(mailer.sent).toHaveLength(0);
  });

  it("returns 202 and mails one link for a known email, storing only the token hash", async () => {
    await register();
    const res = await forgot("A@X.com");
    expect(res.status).toBe(202);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]!.to).toBe("a@x.com");
    expect(mailer.sent[0]!.link).toMatch(/^http:\/\/web\.test\/reset-password\?token=[A-Za-z0-9_-]{43}$/);
    const token = tokenOf(mailer.sent[0]!.link);
    const rows = await db.select().from(passwordResets);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).toBe(hashToken(token));
    const ttl = rows[0]!.expiresAt.getTime() - Date.now();
    expect(ttl).toBeGreaterThan(29 * 60_000);
    expect(ttl).toBeLessThanOrEqual(30 * 60_000);
  });

  it("sends at most 3 reset emails per address per hour, still answering 202", async () => {
    await register();
    const statuses: number[] = [];
    for (let i = 0; i < 4; i++) statuses.push((await forgot("a@x.com")).status);
    expect(statuses).toEqual([202, 202, 202, 202]);
    expect(mailer.sent).toHaveLength(3);
  });

  it("rate limits forgot requests per visitor at 5 per hour", async () => {
    const limited = makeApp({ forgotLimit: undefined });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await forgot(`n${i}@x.com`, limited)).status);
    expect(statuses.slice(0, 5)).toEqual([202, 202, 202, 202, 202]);
    expect(statuses[5]).toBe(429);
  });

  it("resets the password with the mailed token, ending old sessions", async () => {
    const reg = await register();
    const oldCookie = cookieOf(reg);
    await forgot("a@x.com");
    const token = tokenOf(mailer.sent[0]!.link);

    const res = await request(app).post("/api/v1/auth/password/reset").send({ token, password: NEW_PASSWORD });
    expect(res.status).toBe(204);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", oldCookie)).status).toBe(401);
    const login = await request(app).post("/api/v1/auth/login").send({ email: "a@x.com", password: NEW_PASSWORD });
    expect(login.status).toBe(200);
    const oldLogin = await request(app).post("/api/v1/auth/login").send({ email: "a@x.com", password: creds.password });
    expect(oldLogin.status).toBe(401);

    const again = await request(app).post("/api/v1/auth/password/reset").send({ token, password: "another-password-9" });
    expect(again.status).toBe(400);
    expect(again.body).toEqual({ error: "Invalid or expired link" });
  });

  it("unlinks every computer when the password is reset", async () => {
    await register();
    await linkComputer();
    await forgot("a@x.com");
    const token = tokenOf(mailer.sent[0]!.link);
    const res = await request(app).post("/api/v1/auth/password/reset").send({ token, password: NEW_PASSWORD });
    expect(res.status).toBe(204);
    expect(await computers()).toBe(0);
  });

  it("unlinks every computer when the password is changed", async () => {
    const current = cookieOf(await register());
    await linkComputer();
    const res = await request(app)
      .post("/api/v1/auth/password/change")
      .set("Cookie", current)
      .send({ currentPassword: creds.password, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(204);
    expect(await computers()).toBe(0);
  });

  it("marks the user's other unused reset links used after a reset", async () => {
    await register();
    await forgot("a@x.com");
    await forgot("a@x.com");
    const [first, second] = mailer.sent.map((m) => tokenOf(m.link));
    expect((await request(app).post("/api/v1/auth/password/reset").send({ token: second, password: NEW_PASSWORD })).status).toBe(204);
    const res = await request(app).post("/api/v1/auth/password/reset").send({ token: first, password: "another-password-9" });
    expect(res.status).toBe(400);
  });

  it("rejects an expired token", async () => {
    const reg = await register();
    const token = "e".repeat(43);
    await db.insert(passwordResets).values({ userId: reg.body.user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() - 1000) });
    const res = await request(app).post("/api/v1/auth/password/reset").send({ token, password: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid or expired link" });
  });

  it("lets exactly one of two parallel resets with the same token succeed", async () => {
    await register();
    await forgot("a@x.com");
    const token = tokenOf(mailer.sent[0]!.link);
    const send = (password: string) => request(app).post("/api/v1/auth/password/reset").send({ token, password });
    const results = await Promise.all([send(NEW_PASSWORD), send("another-password-9")]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
  });

  it("rejects a reset with a 9-character password and leaves the token usable", async () => {
    await register();
    await forgot("a@x.com");
    const token = tokenOf(mailer.sent[0]!.link);
    const short = await request(app).post("/api/v1/auth/password/reset").send({ token, password: "123456789" });
    expect(short.status).toBe(400);
    const ok = await request(app).post("/api/v1/auth/password/reset").send({ token, password: NEW_PASSWORD });
    expect(ok.status).toBe(204);
  });

  it("rejects a password change with the wrong current password", async () => {
    const cookie = cookieOf(await register());
    const res = await request(app)
      .post("/api/v1/auth/password/change")
      .set("Cookie", cookie)
      .send({ currentPassword: "wrong-password-1", newPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Wrong current password" });
  });

  it("requires a session to change the password", async () => {
    const res = await request(app)
      .post("/api/v1/auth/password/change")
      .send({ currentPassword: creds.password, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(401);
  });

  it("changes the password, keeping the current session and ending the others", async () => {
    const current = cookieOf(await register());
    const other = cookieOf(await request(app).post("/api/v1/auth/login").send({ email: "a@x.com", password: creds.password }));
    const res = await request(app)
      .post("/api/v1/auth/password/change")
      .set("Cookie", current)
      .send({ currentPassword: creds.password, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(204);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", current)).status).toBe(200);
    expect((await request(app).get("/api/v1/auth/me").set("Cookie", other)).status).toBe(401);
    const login = await request(app).post("/api/v1/auth/login").send({ email: "a@x.com", password: NEW_PASSWORD });
    expect(login.status).toBe(200);
  });

  it("reports reset as unavailable and answers forgot with 503 when there is no mailer", async () => {
    const noMail = makeApp({ mailer: null });
    expect((await request(noMail).get("/api/v1/auth/password/status")).body).toEqual({ resetAvailable: false });
    const res = await forgot("a@x.com", noMail);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: "Password reset is temporarily unavailable" });
  });

  it("cleanup removes expired rows older than an hour and keeps live and recent ones", async () => {
    const reg = await register();
    const userId = reg.body.user.id as string;
    const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);
    await db.insert(passwordResets).values([
      { userId, tokenHash: hashToken("old"), expiresAt: hoursAgo(1), createdAt: hoursAgo(2) },
      // Expired but still inside the hourly cap window: it must keep counting towards the cap.
      { userId, tokenHash: hashToken("recent"), expiresAt: new Date(Date.now() - 60_000), createdAt: hoursAgo(0.5) },
      { userId, tokenHash: hashToken("live"), expiresAt: new Date(Date.now() + 60_000) },
    ]);
    expect(await deleteExpiredResets(db)).toBe(1);
    const rows = await db.select().from(passwordResets);
    expect(rows.map((r) => r.tokenHash).sort()).toEqual([hashToken("live"), hashToken("recent")].sort());
    expect(await db.select().from(users).where(eq(users.id, userId))).toHaveLength(1);
  });
});

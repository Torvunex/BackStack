import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Options } from "express-rate-limit";
import { createApp } from "../app.js";
import { db, pool } from "./index.js";
import { PgRateLimitStore, deleteExpiredRateLimits } from "./rateLimitStore.js";

const store = (name: string, windowMs = 60_000) => {
  const s = new PgRateLimitStore(db, name);
  s.init({ windowMs } as Options);
  return s;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

afterAll(async () => {
  await pool.end();
});

describe("rate limits kept in Postgres", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
    await pool.query("TRUNCATE rate_limits");
  });

  it("keeps counting after the API restarts", async () => {
    const bad = { email: "nobody@x.com", password: "wrong-password-1" };
    const first = createApp({ pingDb: async () => "now", db, loginLimit: 2 });
    expect((await request(first).post("/api/v1/auth/login").send(bad)).status).toBe(401);
    expect((await request(first).post("/api/v1/auth/login").send(bad)).status).toBe(401);
    // A new app is what Render runs after a deploy or a wake-up: the memory store would start again at zero.
    const afterRestart = createApp({ pingDb: async () => "now", db, loginLimit: 2 });
    const res = await request(afterRestart).post("/api/v1/auth/login").send(bad);
    expect(res.status).toBe(429);
    expect(res.body).toEqual({ error: "Too many attempts, try again later" });
  });

  it("counts each hit and says when the window ends", async () => {
    const s = store("login");
    const before = Date.now();
    expect((await s.increment("1.2.3.4")).totalHits).toBe(1);
    const second = await s.increment("1.2.3.4");
    expect(second.totalHits).toBe(2);
    expect(second.resetTime!.getTime()).toBeGreaterThanOrEqual(before + 59_000);
    expect(second.resetTime!.getTime()).toBeLessThanOrEqual(Date.now() + 61_000);
  });

  it("starts a new window once the old one has ended", async () => {
    const s = store("login", 100);
    await s.increment("1.2.3.4");
    await s.increment("1.2.3.4");
    await sleep(200);
    expect((await s.increment("1.2.3.4")).totalHits).toBe(1);
  });

  it("counts every one of many hits that arrive at once", async () => {
    const s = store("login");
    const results = await Promise.all(Array.from({ length: 20 }, () => s.increment("1.2.3.4")));
    expect(results.map((r) => r.totalHits).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it("keeps each limiter's counts apart for the same visitor", async () => {
    await store("login").increment("1.2.3.4");
    await store("login").increment("1.2.3.4");
    expect((await store("register").increment("1.2.3.4")).totalHits).toBe(1);
    expect((await store("login").increment("5.6.7.8")).totalHits).toBe(1);
  });

  it("takes back a hit and resets a visitor", async () => {
    const s = store("login");
    await s.increment("1.2.3.4");
    await s.increment("1.2.3.4");
    await s.decrement("1.2.3.4");
    expect((await s.get("1.2.3.4"))?.totalHits).toBe(1);
    await s.resetKey("1.2.3.4");
    expect(await s.get("1.2.3.4")).toBeUndefined();
    expect((await s.increment("1.2.3.4")).totalHits).toBe(1);
  });

  it("cleans up only windows that have ended", async () => {
    await store("old", 50).increment("1.2.3.4");
    await store("current").increment("1.2.3.4");
    await sleep(100);
    expect(await deleteExpiredRateLimits(db)).toBe(1);
    const { rows } = await pool.query("select key from rate_limits");
    expect(rows).toHaveLength(1);
    expect(rows[0].key).toMatch(/^current:/);
  });

  it("stores only a hash of each key: no email addresses, IPs or passwords", async () => {
    const app = createApp({ pingDb: async () => "now", db });
    await request(app).post("/api/v1/auth/login").send({ email: "someone@x.com", password: "my-secret-password" });
    const { rows } = await pool.query("select key from rate_limits order by key");
    expect(rows.map((r) => r.key.split(":")[0]).sort()).toEqual(["login", "login-account"]);
    for (const { key } of rows) {
      expect(key).toMatch(/^[a-z-]+:[0-9a-f]{64}$/);
      expect(key).not.toMatch(/someone|127\.0\.0\.1|my-secret/);
    }
  });
});

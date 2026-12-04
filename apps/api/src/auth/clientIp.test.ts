import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import rateLimit from "express-rate-limit";
import { CLIENT_IP_HEADER, PROXY_SECRET_HEADER, proxiedClientIp, rateLimitKey } from "./clientIp.js";

const SECRET = "s".repeat(40);

// Tiny app that reports what proxiedClientIp sees, plus a limit of 1 request per key.
function appWith(secret: string | undefined) {
  const app = express();
  app.get("/ip", (req, res) => res.json({ ip: proxiedClientIp(req, secret) }));
  app.get("/limited", rateLimit({ windowMs: 60_000, limit: 1, keyGenerator: rateLimitKey(secret) }), (_req, res) =>
    res.json({ ok: true }),
  );
  return app;
}

describe("proxiedClientIp", () => {
  it("trusts the forwarded IP only with the matching secret", async () => {
    const app = appWith(SECRET);
    const ok = await request(app).get("/ip").set(PROXY_SECRET_HEADER, SECRET).set(CLIENT_IP_HEADER, "203.0.113.7");
    expect(ok.body.ip).toBe("203.0.113.7");

    const wrong = await request(app).get("/ip").set(PROXY_SECRET_HEADER, "nope").set(CLIENT_IP_HEADER, "203.0.113.7");
    expect(wrong.body.ip).toBeNull();

    const missing = await request(app).get("/ip").set(CLIENT_IP_HEADER, "203.0.113.7");
    expect(missing.body.ip).toBeNull();
  });

  it("ignores the header when no secret is configured, and rejects non-IP values", async () => {
    const noSecret = await request(appWith(undefined)).get("/ip").set(PROXY_SECRET_HEADER, SECRET).set(CLIENT_IP_HEADER, "203.0.113.7");
    expect(noSecret.body.ip).toBeNull();

    const junk = await request(appWith(SECRET)).get("/ip").set(PROXY_SECRET_HEADER, SECRET).set(CLIENT_IP_HEADER, "not-an-ip");
    expect(junk.body.ip).toBeNull();
  });
});

describe("rateLimitKey", () => {
  it("gives each proxied visitor their own limit", async () => {
    const app = appWith(SECRET);
    const hit = (ip: string) => request(app).get("/limited").set(PROXY_SECRET_HEADER, SECRET).set(CLIENT_IP_HEADER, ip);
    expect((await hit("203.0.113.1")).status).toBe(200);
    expect((await hit("203.0.113.2")).status).toBe(200); // different visitor, same proxy
    expect((await hit("203.0.113.1")).status).toBe(429);
  });

  it("can't be dodged by spoofing the IP header without the secret", async () => {
    const app = appWith(SECRET);
    const spoof = (ip: string) => request(app).get("/limited").set(CLIENT_IP_HEADER, ip);
    expect((await spoof("198.51.100.1")).status).toBe(200);
    expect((await spoof("198.51.100.2")).status).toBe(429); // keyed by the real connecting IP
  });
});

import { describe, test, expect } from "vitest";
import request from "supertest";
import { createApp } from "./app";

describe("GET /api/health", () => {
  test("answers 200 with the database up, never cached", async () => {
    const app = createApp({ pingDb: async () => "now" });
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "ok", commit: null });
    expect(res.headers["cache-control"]).toBe("no-store");
  });
  test("answers 503 when the database ping fails", async () => {
    const app = createApp({ pingDb: async () => { throw new Error("down"); } });
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "error", db: "down", commit: null });
    expect(res.headers["cache-control"]).toBe("no-store");
  });
  test("answers 503 instead of hanging when the database stalls", async () => {
    const app = createApp({ pingDb: () => new Promise<string>(() => {}), healthTimeoutMs: 50 });
    const started = Date.now();
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: "error", db: "down" });
    expect(Date.now() - started).toBeLessThan(1000);
  });
  test("names the deployed commit, shortened", async () => {
    const app = createApp({ pingDb: async () => "now", commit: "d7c29f932039d451679aef9c2addb249247cd948" });
    const res = await request(app).get("/api/health");
    expect(res.body.commit).toBe("d7c29f9");
  });
  test("does not reveal the database server's time", async () => {
    const app = createApp({ pingDb: async () => "Wed Dec 23 2026 10:42:32 GMT+0000" });
    const res = await request(app).get("/api/health");
    expect(JSON.stringify(res.body)).not.toMatch(/2026/);
  });
  test("the old /api/v1/health path gives the same answer", async () => {
    const app = createApp({ pingDb: async () => { throw new Error("down"); } });
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: "error", db: "down" });
  });
});

describe("GET /api/v1/live", () => {
  test("answers 200 without touching the database", async () => {
    let pinged = false;
    const app = createApp({ pingDb: async () => ((pinged = true), "now") });
    const res = await request(app).get("/api/v1/live");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(pinged).toBe(false);
  });
});

describe("fallback handlers", () => {
  const app = createApp({ pingDb: async () => "now" });
  test("unknown routes return a JSON 404", async () => {
    const res = await request(app).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/json/);
    expect(res.body).toEqual({ error: "Not found" });
  });
  test("malformed JSON returns a JSON 400, not an HTML page", async () => {
    const res = await request(app).post("/api/v1/nope").set("content-type", "application/json").send("{bad");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid request body" });
  });
});

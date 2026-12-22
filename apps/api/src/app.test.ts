import { describe, test, expect } from "vitest";
import request from "supertest";
import { createApp } from "./app";

describe("GET /api/v1/health", () => {
  test("returns 200 ok with db time when the ping succeeds", async () => {
    const app = createApp({ pingDb: async () => "2026-01-01T00:00:00Z" });
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "connected" });
  });
  test("returns 500 error when the ping rejects", async () => {
    const app = createApp({ pingDb: async () => { throw new Error("down"); } });
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ status: "error", db: "disconnected" });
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

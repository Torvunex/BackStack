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

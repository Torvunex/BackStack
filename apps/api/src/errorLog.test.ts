import { describe, test, expect } from "vitest";
import express from "express";
import request from "supertest";
import { errorHandler } from "./errorLog";
import { createApp } from "./app";

function appThatThrows(err: unknown) {
  const lines: string[] = [];
  const app = express();
  app.use(express.json());
  app.all("/{*any}", () => {
    throw err;
  });
  app.use(errorHandler((line) => lines.push(line)));
  return { app, lines };
}

describe("API error log", () => {
  test("writes one line with the method, path and error, and answers 500", async () => {
    const { app, lines } = appThatThrows(new TypeError("cannot read 'id' of undefined"));
    const res = await request(app).get("/api/v1/tracks/backend");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^API error: GET \/api\/v1\/tracks\/backend 500 TypeError: cannot read 'id' of undefined/);
    expect(lines[0]).not.toContain("\n");
  });

  test("names where it was thrown, from the stack, on the same line", async () => {
    const { app, lines } = appThatThrows(new Error("boom"));
    await request(app).get("/x");
    expect(lines[0]).toMatch(/ at .*errorLog\.test\.ts:\d+/);
  });

  test("includes the database error code but not its detail, which holds row values", async () => {
    const err = Object.assign(new Error('duplicate key value violates unique constraint "users_email_unique"'), {
      code: "23505",
      detail: "Key (email)=(someone@example.com) already exists.",
    });
    const { app, lines } = appThatThrows(err);
    await request(app).post("/api/v1/auth/register").send({ email: "someone@example.com", password: "hunter2hunter2" });
    expect(lines[0]).toContain("23505");
    expect(lines[0]).not.toContain("someone@example.com");
    expect(lines[0]).not.toContain("hunter2");
  });

  test("never writes the query string, cookies or headers", async () => {
    const { app, lines } = appThatThrows(new Error("boom"));
    await request(app)
      .get("/api/v1/lab/link/lookup?code=SECRET-CODE")
      .set("Cookie", "bs_session=session-secret")
      .set("Authorization", "Bearer device-secret");
    expect(lines[0]).toContain("GET /api/v1/lab/link/lookup 500");
    expect(lines[0]).not.toMatch(/SECRET-CODE|session-secret|device-secret/);
  });

  test("hides passwords in connection strings and keeps the line short", async () => {
    const { app, lines } = appThatThrows(
      new Error(`connect failed for postgres://backstack:p4ssw0rd@db.example.com/app\n${"x".repeat(2000)}`),
    );
    await request(app).get("/x");
    expect(lines[0]).not.toContain("p4ssw0rd");
    expect(lines[0]).toContain("postgres://[redacted]@db.example.com/app");
    expect(lines[0]).not.toContain("\n");
    expect(lines[0].length).toBeLessThan(600);
  });

  test("copes with something thrown that is not an Error", async () => {
    const { app, lines } = appThatThrows("plain string");
    const res = await request(app).get("/x");
    expect(res.status).toBe(500);
    expect(lines[0]).toBe("API error: GET /x 500 plain string");
  });

  test("the app sends a route's crash to its logger as one line", async () => {
    const lines: string[] = [];
    // A database that fails on every call: any signed-in request crashes inside the route.
    const db = new Proxy({}, { get: () => { throw new Error("database exploded"); } }) as never;
    const app = createApp({ pingDb: async () => "now", db, logError: (line) => lines.push(line) });
    const res = await request(app).get("/api/v1/auth/me").set("Cookie", "bs_session=session-secret");
    expect(res.status).toBe(500);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^API error: GET \/api\/v1\/auth\/me 500 Error: database exploded/);
    expect(lines[0]).not.toContain("session-secret");
  });

  test("does not log bad request bodies, which are the visitor's mistake", async () => {
    const lines: string[] = [];
    const app = createApp({ pingDb: async () => "now", logError: (line) => lines.push(line) });
    const res = await request(app).post("/api/v1/anything").set("Content-Type", "application/json").send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "Invalid request body" });
    expect(lines).toEqual([]);
  });
});

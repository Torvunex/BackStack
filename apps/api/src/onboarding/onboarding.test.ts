import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";

const app = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 1000 });
const creds = { email: "a@x.com", password: "correct-horse-battery", displayName: "Ann", timezone: "Asia/Dhaka" };
const cookieOf = (res: request.Response) => (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
const signUp = async (email = creds.email) =>
  request(app).post("/api/v1/auth/register").send({ ...creds, email });
const full = { status: "completed", goal: "job", experience: "little", weeklyTime: "2-4h", startChoice: "first" };

describe("onboarding", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });
  afterAll(async () => {
    await pool.end();
  });

  it("register returns onboarded false", async () => {
    const reg = await signUp();
    expect(reg.body.user.onboarded).toBe(false);
  });

  it("POST /offered is idempotent and flips onboarded on /me and login", async () => {
    const cookie = cookieOf(await signUp());
    expect((await request(app).post("/api/v1/onboarding/offered").set("Cookie", cookie)).status).toBe(204);
    expect((await request(app).post("/api/v1/onboarding/offered").set("Cookie", cookie)).status).toBe(204);
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie);
    expect(me.body.user.onboarded).toBe(true);
    const login = await request(app).post("/api/v1/auth/login").send({ email: creds.email, password: creds.password });
    expect(login.body.user.onboarded).toBe(true);
    const got = await request(app).get("/api/v1/onboarding").set("Cookie", cookie);
    expect(got.status).toBe(200);
    expect(got.body.onboarding).toMatchObject({
      goal: null, goalOther: null, experience: null, weeklyTime: null, startChoice: null,
      completedAt: null, skippedAt: null,
    });
    expect(typeof got.body.onboarding.offeredAt).toBe("string");
  });

  it("GET returns null before anything is recorded", async () => {
    const cookie = cookieOf(await signUp());
    const got = await request(app).get("/api/v1/onboarding").set("Cookie", cookie);
    expect(got.body).toEqual({ onboarding: null });
  });

  it("PUT completed without experience is 400", async () => {
    const cookie = cookieOf(await signUp());
    const { experience: _e, ...body } = full;
    const res = await request(app).put("/api/v1/onboarding").set("Cookie", cookie).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Invalid input");
    expect(Array.isArray(res.body.issues)).toBe(true);
  });

  it("a redo with skipped overwrites answers and swaps the timestamps", async () => {
    const cookie = cookieOf(await signUp());
    const first = await request(app).put("/api/v1/onboarding").set("Cookie", cookie).send(full);
    expect(first.status).toBe(200);
    expect(first.body.onboarding.completedAt).not.toBeNull();
    expect(first.body.onboarding.skippedAt).toBeNull();
    const second = await request(app)
      .put("/api/v1/onboarding").set("Cookie", cookie).send({ status: "skipped", goal: "curious" });
    expect(second.status).toBe(200);
    expect(second.body.onboarding).toMatchObject({
      goal: "curious", experience: null, weeklyTime: null, startChoice: null, completedAt: null,
    });
    expect(second.body.onboarding.skippedAt).not.toBeNull();
    expect(second.body.onboarding.offeredAt).toBe(first.body.onboarding.offeredAt);
  });

  it("keeps offeredAt from POST /offered when PUT follows", async () => {
    const cookie = cookieOf(await signUp());
    await request(app).post("/api/v1/onboarding/offered").set("Cookie", cookie);
    const offered = (await request(app).get("/api/v1/onboarding").set("Cookie", cookie)).body.onboarding.offeredAt;
    const put = await request(app).put("/api/v1/onboarding").set("Cookie", cookie).send(full);
    expect(put.body.onboarding.offeredAt).toBe(offered);
  });

  it("stores a blank goalOther as null and trims a real one", async () => {
    const cookie = cookieOf(await signUp());
    const blank = await request(app)
      .put("/api/v1/onboarding").set("Cookie", cookie).send({ ...full, goal: "other", goalOther: "   " });
    expect(blank.body.onboarding.goalOther).toBeNull();
    const real = await request(app)
      .put("/api/v1/onboarding").set("Cookie", cookie).send({ ...full, goal: "other", goalOther: "  robots " });
    expect(real.body.onboarding.goalOther).toBe("robots");
  });

  it("does not leak one user's row to another", async () => {
    const a = cookieOf(await signUp("a@x.com"));
    const b = cookieOf(await signUp("b@x.com"));
    await request(app).put("/api/v1/onboarding").set("Cookie", a).send(full);
    const got = await request(app).get("/api/v1/onboarding").set("Cookie", b);
    expect(got.body).toEqual({ onboarding: null });
    const me = await request(app).get("/api/v1/auth/me").set("Cookie", b);
    expect(me.body.user.onboarded).toBe(false);
  });

  it("requires a session on every route", async () => {
    expect((await request(app).get("/api/v1/onboarding")).status).toBe(401);
    expect((await request(app).post("/api/v1/onboarding/offered")).status).toBe(401);
    expect((await request(app).put("/api/v1/onboarding").send(full)).status).toBe(401);
  });
});

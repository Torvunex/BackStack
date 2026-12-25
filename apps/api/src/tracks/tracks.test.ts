import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";
import { userTracks } from "../db/schema.js";

const app = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 1000 });
const creds = { email: "a@x.com", password: "correct-horse-battery", displayName: "Ann", timezone: "Asia/Dhaka" };

describe("tracks", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
    await pool.query("TRUNCATE user_tracks");
  });
  afterAll(async () => {
    await pool.end();
  });

  async function signUp() {
    const res = await request(app).post("/api/v1/auth/register").send(creds);
    return { cookie: (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!, id: res.body.user.id as string };
  }

  it("GET /me is null before a choice", async () => {
    const { cookie } = await signUp();
    const res = await request(app).get("/api/v1/tracks/me").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ track: null });
  });

  it("PUT /me saves and GET returns it", async () => {
    const { cookie } = await signUp();
    const put = await request(app).put("/api/v1/tracks/me").set("Cookie", cookie).send({ track: "python" });
    expect(put.status).toBe(200);
    expect(put.body).toEqual({ track: "python" });
    const res = await request(app).get("/api/v1/tracks/me").set("Cookie", cookie);
    expect(res.body).toEqual({ track: "python" });
  });

  it("PUT /me replaces an earlier choice", async () => {
    const { cookie, id } = await signUp();
    await request(app).put("/api/v1/tracks/me").set("Cookie", cookie).send({ track: "node" });
    await request(app).put("/api/v1/tracks/me").set("Cookie", cookie).send({ track: "python" });
    const res = await request(app).get("/api/v1/tracks/me").set("Cookie", cookie);
    expect(res.body).toEqual({ track: "python" });
    const rows = (await db.select().from(userTracks)).filter((r) => r.userId === id);
    expect(rows).toHaveLength(1);
  });

  it("PUT /me accepts go", async () => {
    const { cookie } = await signUp();
    const put = await request(app).put("/api/v1/tracks/me").set("Cookie", cookie).send({ track: "go" });
    expect(put.status).toBe(200);
    expect(put.body).toEqual({ track: "go" });
    const res = await request(app).get("/api/v1/tracks/me").set("Cookie", cookie);
    expect(res.body).toEqual({ track: "go" });
  });

  it("PUT /me rejects other tracks", async () => {
    const { cookie } = await signUp();
    for (const body of [{ track: "ruby" }, {}, { track: 1 }]) {
      const res = await request(app).put("/api/v1/tracks/me").set("Cookie", cookie).send(body);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid input");
    }
  });

  it("the database accepts go", async () => {
    const { id } = await signUp();
    await db.insert(userTracks).values({ userId: id, track: "go" });
    const rows = (await db.select().from(userTracks)).filter((r) => r.userId === id);
    expect(rows.map((r) => r.track)).toEqual(["go"]);
  });

  it("signed out gets 401", async () => {
    expect((await request(app).get("/api/v1/tracks/me")).status).toBe(401);
    expect((await request(app).put("/api/v1/tracks/me").send({ track: "node" })).status).toBe(401);
  });
});

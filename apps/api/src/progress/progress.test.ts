import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";
import { dailyActivity, lessonProgress, lessonSkips } from "../db/schema.js";
import { computeStreak, localDay } from "./streak.js";
import { completeLesson } from "./service.js";

const lessonSlugs = new Set(["what-is-a-server", "l1", "a", "b", "track-t1", "track-t2"]);
const app = createApp({ pingDb: async () => "now", db, loginLimit: 1000, registerLimit: 1000, lessonSlugs });
const creds = { email: "a@x.com", password: "correct-horse-battery", displayName: "Ann", timezone: "Asia/Dhaka" };

describe("computeStreak", () => {
  it("counts three consecutive days ending today", () => {
    expect(computeStreak(["2026-03-01", "2026-03-02", "2026-03-03"], "2026-03-03")).toBe(3);
  });
  it("keeps a streak that ends yesterday", () => {
    expect(computeStreak(["2026-03-01", "2026-03-02"], "2026-03-03")).toBe(2);
  });
  it("returns 0 after a two-day gap", () => {
    expect(computeStreak(["2026-03-01"], "2026-03-03")).toBe(0);
  });
  it("handles month and year boundaries and unsorted or duplicate input", () => {
    expect(computeStreak(["2027-01-01", "2026-12-31", "2026-12-30", "2026-12-31"], "2027-01-01")).toBe(3);
  });
  it("returns 0 for no days", () => {
    expect(computeStreak([], "2026-03-03")).toBe(0);
  });
});

describe("localDay", () => {
  it("counts 23:30 in Asia/Dhaka for that local day", () => {
    // 23:30 Dhaka (UTC+6) on 5 Mar is 17:30 UTC on 5 Mar
    expect(localDay(new Date("2026-03-05T17:30:00Z"), "Asia/Dhaka")).toBe("2026-03-05");
  });
  it("uses the learner's day when UTC has already rolled over", () => {
    // 23:30 in America/Los_Angeles (UTC-8) on 5 Mar is 07:30 UTC on 6 Mar
    expect(localDay(new Date("2026-03-06T07:30:00Z"), "America/Los_Angeles")).toBe("2026-03-05");
  });
  it("uses the next local day when local time has rolled over but UTC has not", () => {
    // 01:00 Dhaka on 6 Mar is 19:00 UTC on 5 Mar
    expect(localDay(new Date("2026-03-05T19:00:00Z"), "Asia/Dhaka")).toBe("2026-03-06");
  });
});

describe("progress", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });
  afterAll(async () => {
    await pool.end();
  });

  async function signUp(timezone = "Asia/Dhaka") {
    const res = await request(app).post("/api/v1/auth/register").send({ ...creds, timezone });
    return { cookie: (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!, id: res.body.user.id as string };
  }

  it("completing a lesson twice records it once", async () => {
    const { cookie } = await signUp();
    const first = await request(app).post("/api/v1/progress/lessons/what-is-a-server/complete").set("Cookie", cookie);
    const second = await request(app).post("/api/v1/progress/lessons/what-is-a-server/complete").set("Cookie", cookie);
    expect(first.body).toEqual({ newlyCompleted: true, streak: 1 });
    expect(second.body).toEqual({ newlyCompleted: false, streak: 1 });
  });

  it("completes concurrently, recording the lesson once", async () => {
    const { cookie } = await signUp();
    const rs = await Promise.all(
      Array.from({ length: 5 }, () => request(app).post("/api/v1/progress/lessons/l1/complete").set("Cookie", cookie)),
    );
    expect(rs.filter((r) => r.body.newlyCompleted).length).toBe(1);
    expect((await request(app).get("/api/v1/progress").set("Cookie", cookie)).body.completed).toEqual(["l1"]);
  });

  it("requires auth and rejects malformed slugs", async () => {
    expect((await request(app).post("/api/v1/progress/lessons/x/complete")).status).toBe(401);
    expect((await request(app).get("/api/v1/progress")).status).toBe(401);
    const { cookie } = await signUp();
    expect((await request(app).post("/api/v1/progress/lessons/Bad Slug!/complete").set("Cookie", cookie)).status).toBe(400);
  });

  it("rejects lessons that don't exist, without saving progress", async () => {
    const { cookie } = await signUp();
    const res = await request(app).post("/api/v1/progress/lessons/made-up-lesson/complete").set("Cookie", cookie);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Unknown lesson" });
    const progress = await request(app).get("/api/v1/progress").set("Cookie", cookie);
    expect(progress.body).toEqual({ completed: [], skipped: [], streak: 0 });
  });

  describe("lesson skips", () => {
    const put = (cookie: string, slugs: unknown) =>
      request(app).put("/api/v1/progress/skips").set("Cookie", cookie).send({ slugs });
    const get = async (cookie: string) => (await request(app).get("/api/v1/progress").set("Cookie", cookie)).body;

    it("stores skips without touching the streak or daily activity", async () => {
      const { cookie } = await signUp();
      const res = await put(cookie, ["a", "b"]);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ skipped: ["a", "b"] });
      const p = await get(cookie);
      expect(p).toEqual({ completed: [], skipped: ["a", "b"], streak: 0 });
      expect(await db.select().from(dailyActivity)).toHaveLength(0);
    });

    it("replaces the previous set and clears with an empty list", async () => {
      const { cookie } = await signUp();
      await put(cookie, ["a", "b"]);
      expect((await put(cookie, ["b"])).body).toEqual({ skipped: ["b"] });
      expect((await get(cookie)).skipped).toEqual(["b"]);
      expect((await put(cookie, [])).body).toEqual({ skipped: [] });
      expect((await get(cookie)).skipped).toEqual([]);
    });

    it("deduplicates and does not store completed slugs", async () => {
      const { cookie } = await signUp();
      await request(app).post("/api/v1/progress/lessons/a/complete").set("Cookie", cookie);
      const res = await put(cookie, ["a", "b", "b"]);
      expect(res.body).toEqual({ skipped: ["b"] });
      expect((await get(cookie)).skipped).toEqual(["b"]);
    });

    it("rejects unknown slugs with 400 and leaves the previous set intact", async () => {
      const { cookie } = await signUp();
      await put(cookie, ["a"]);
      const res = await put(cookie, ["b", "made-up"]);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: "Unknown lesson" });
      expect((await get(cookie)).skipped).toEqual(["a"]);
    });

    const putScoped = (cookie: string, scope: string, slugs: unknown) =>
      request(app).put("/api/v1/progress/skips").set("Cookie", cookie).send({ scope, slugs });

    it("track skips leave foundation skips alone", async () => {
      const { cookie } = await signUp();
      await put(cookie, ["a"]);
      expect((await putScoped(cookie, "track", ["track-t2"])).body).toEqual({ skipped: ["track-t2"] });
      expect((await get(cookie)).skipped).toEqual(["a", "track-t2"]);
      await putScoped(cookie, "track", []);
      expect((await get(cookie)).skipped).toEqual(["a"]);
    });

    it("foundation skips leave track skips alone", async () => {
      const { cookie } = await signUp();
      await putScoped(cookie, "track", ["track-t2"]);
      await put(cookie, ["a"]);
      expect((await get(cookie)).skipped).toEqual(["a", "track-t2"]);
      await put(cookie, []);
      expect((await get(cookie)).skipped).toEqual(["track-t2"]);
    });

    it("a slug from the other list is 400", async () => {
      const { cookie } = await signUp();
      expect((await putScoped(cookie, "track", ["a"])).status).toBe(400);
      expect((await put(cookie, ["track-t1"])).status).toBe(400);
    });

    it("requires auth and a valid body", async () => {
      expect((await request(app).put("/api/v1/progress/skips").send({ slugs: [] })).status).toBe(401);
      const { cookie } = await signUp();
      expect((await put(cookie, "nope")).status).toBe(400);
    });

    it("completing a skipped lesson records it once and removes the skip", async () => {
      const { cookie } = await signUp();
      await put(cookie, ["a", "b"]);
      const first = await request(app).post("/api/v1/progress/lessons/a/complete").set("Cookie", cookie);
      const second = await request(app).post("/api/v1/progress/lessons/a/complete").set("Cookie", cookie);
      expect(first.body).toMatchObject({ newlyCompleted: true });
      expect(second.body).toMatchObject({ newlyCompleted: false });
      expect(await get(cookie)).toMatchObject({ completed: ["a"], skipped: ["b"] });
    });

    it("GET /progress never reports a completed lesson as skipped, even if a stale skip row exists", async () => {
      const { cookie, id } = await signUp();
      await db.insert(lessonProgress).values({ userId: id, lessonSlug: "a" });
      await db.insert(lessonSkips).values([{ userId: id, lessonSlug: "a" }, { userId: id, lessonSlug: "b" }]);
      expect(await get(cookie)).toMatchObject({ completed: ["a"], skipped: ["b"] });
    });
  });

  it("completing a track lesson records it", async () => {
    const { cookie } = await signUp();
    const res = await request(app).post("/api/v1/progress/lessons/track-t1/complete").set("Cookie", cookie);
    expect(res.status).toBe(200);
    const p = await request(app).get("/api/v1/progress").set("Cookie", cookie);
    expect(p.body.completed).toContain("track-t1");
  });

  it("unknown track slug is 404", async () => {
    const { cookie } = await signUp();
    const res = await request(app).post("/api/v1/progress/lessons/track-nope/complete").set("Cookie", cookie);
    expect(res.status).toBe(404);
  });

  it("GET /progress returns completed slugs and the streak", async () => {
    const { cookie } = await signUp();
    await request(app).post("/api/v1/progress/lessons/a/complete").set("Cookie", cookie);
    await request(app).post("/api/v1/progress/lessons/b/complete").set("Cookie", cookie);
    const res = await request(app).get("/api/v1/progress").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.completed.sort()).toEqual(["a", "b"]);
    expect(res.body.streak).toBe(1);
  });

  it("records the day in the learner's timezone, not UTC", async () => {
    const { id } = await signUp("Asia/Dhaka");
    // 01:00 Dhaka on 6 Mar == 19:00 UTC on 5 Mar
    await completeLesson(db, { id, timezone: "Asia/Dhaka" }, "late", new Date("2026-03-05T19:00:00Z"));
    const rows = await db.select().from(dailyActivity);
    expect(rows.map((r) => r.day)).toEqual(["2026-03-06"]);
  });

  it("a new learner starts with nothing completed or skipped and no streak", async () => {
    const { cookie } = await signUp();
    const res = await request(app).get("/api/v1/progress").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ completed: [], skipped: [], streak: 0 });
  });

  it("one learner's progress and skips never show up for another", async () => {
    const ann = await signUp();
    await request(app).post("/api/v1/progress/lessons/a/complete").set("Cookie", ann.cookie);
    await request(app).put("/api/v1/progress/skips").set("Cookie", ann.cookie).send({ scope: "foundation", slugs: ["b"] });
    const bob = (await request(app).post("/api/v1/auth/register").send({ ...creds, email: "bob@x.com" })).headers["set-cookie"] as unknown as string[];
    const bobCookie = bob[0]!.split(";")[0]!;
    expect((await request(app).get("/api/v1/progress").set("Cookie", bobCookie)).body).toEqual({ completed: [], skipped: [], streak: 0 });
    // Bob clearing his skips leaves Ann's alone.
    await request(app).put("/api/v1/progress/skips").set("Cookie", bobCookie).send({ scope: "foundation", slugs: [] });
    expect((await request(app).get("/api/v1/progress").set("Cookie", ann.cookie)).body).toMatchObject({ completed: ["a"], skipped: ["b"], streak: 1 });
  });

  it("progress belongs to the account, so it is still there after signing out and back in", async () => {
    const { cookie } = await signUp();
    await request(app).post("/api/v1/progress/lessons/l1/complete").set("Cookie", cookie);
    await request(app).post("/api/v1/auth/logout").set("Cookie", cookie);
    const login = await request(app).post("/api/v1/auth/login").send({ email: creds.email, password: creds.password });
    const fresh = (login.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
    expect((await request(app).get("/api/v1/progress").set("Cookie", fresh)).body).toMatchObject({ completed: ["l1"], streak: 1 });
  });

  it("refuses a lesson name over 100 characters, or with capitals, dots or slashes", async () => {
    const { cookie } = await signUp();
    for (const slug of ["a".repeat(101), "What-Is", "a..b", "a%2Fb", "-a", "a-"]) {
      const res = await request(app).post(`/api/v1/progress/lessons/${slug}/complete`).set("Cookie", cookie);
      expect(res.status, slug.slice(0, 20)).toBe(400);
    }
    expect((await db.select().from(lessonProgress)).length).toBe(0);
  });

  it("builds a streak across consecutive local days", async () => {
    const { id } = await signUp("Asia/Dhaka");
    const u = { id, timezone: "Asia/Dhaka" };
    await completeLesson(db, u, "l1", new Date("2026-03-04T10:00:00Z"));
    await completeLesson(db, u, "l2", new Date("2026-03-05T10:00:00Z"));
    const r = await completeLesson(db, u, "l3", new Date("2026-03-06T10:00:00Z"));
    expect(r).toMatchObject({ newlyCompleted: true, streak: 3 });
  });
});

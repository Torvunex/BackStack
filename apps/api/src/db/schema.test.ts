import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { pool, db } from "./index.js";
import { lessonSkips, passwordResets, userOnboarding, users } from "./schema.js";

async function makeUser(email = "a@x.com") {
  const [u] = await db
    .insert(users)
    .values({ email, passwordHash: "h", displayName: "A", timezone: "UTC" })
    .returning();
  return u!;
}

describe("schema", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
  });
  afterAll(async () => {
    await pool.end();
  });

  it("rejects emails that differ only by case", async () => {
    await db.insert(users).values({ email: "a@x.com", passwordHash: "h", displayName: "A", timezone: "UTC" });
    await expect(
      db.insert(users).values({ email: "A@X.com", passwordHash: "h", displayName: "B", timezone: "UTC" }),
    ).rejects.toThrow();
  });

  it("creates the onboarding, skip and reset tables", async () => {
    const { rows } = await pool.query(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name = any($1)",
      [["user_onboarding", "lesson_skips", "password_resets"]],
    );
    expect(rows.map((r) => r.table_name).sort()).toEqual(["lesson_skips", "password_resets", "user_onboarding"]);
  });

  it("deleting a user removes their rows in all three tables", async () => {
    const u = await makeUser();
    await db.insert(userOnboarding).values({ userId: u.id, offeredAt: new Date() });
    await db.insert(lessonSkips).values({ userId: u.id, lessonSlug: "intro" });
    await db.insert(passwordResets).values({ userId: u.id, tokenHash: "t1", expiresAt: new Date() });
    await db.execute(sql`delete from users where id = ${u.id}`);
    for (const t of ["user_onboarding", "lesson_skips", "password_resets"]) {
      const { rows } = await pool.query(`select count(*)::int as n from ${t}`);
      expect(rows[0].n, t).toBe(0);
    }
  });

  it("rejects a duplicate (user, slug) lesson skip", async () => {
    const u = await makeUser();
    await db.insert(lessonSkips).values({ userId: u.id, lessonSlug: "intro" });
    await expect(db.insert(lessonSkips).values({ userId: u.id, lessonSlug: "intro" })).rejects.toThrow();
  });

  it("rejects a duplicate password reset token_hash", async () => {
    const u = await makeUser();
    await db.insert(passwordResets).values({ userId: u.id, tokenHash: "dup", expiresAt: new Date() });
    await expect(
      db.insert(passwordResets).values({ userId: u.id, tokenHash: "dup", expiresAt: new Date() }),
    ).rejects.toThrow();
  });

  it("rejects goal_other longer than 200 characters", async () => {
    const u = await makeUser();
    await expect(
      db.insert(userOnboarding).values({ userId: u.id, offeredAt: new Date(), goalOther: "x".repeat(201) }),
    ).rejects.toThrow();
    await db.insert(userOnboarding).values({ userId: u.id, offeredAt: new Date(), goalOther: "x".repeat(200) });
  });
});

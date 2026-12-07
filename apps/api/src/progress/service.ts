import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { dailyActivity, lessonProgress, lessonSkips, users } from "../db/schema.js";
import { computeStreak, localDay } from "./streak.js";

export const XP_PER_LESSON = 10;
type Learner = { id: string; timezone: string };

async function streakFor(db: Db, user: Learner, now: Date) {
  const rows = await db.select({ day: dailyActivity.day }).from(dailyActivity).where(eq(dailyActivity.userId, user.id));
  return computeStreak(rows.map((r) => r.day), localDay(now, user.timezone));
}

export async function completeLesson(db: Db, user: Learner, slug: string, now = new Date()) {
  const { xpAwarded, totalXp } = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(lessonProgress)
      .values({ userId: user.id, lessonSlug: slug, completedAt: now })
      .onConflictDoNothing()
      .returning({ slug: lessonProgress.lessonSlug });
    await tx.delete(lessonSkips).where(and(eq(lessonSkips.userId, user.id), eq(lessonSkips.lessonSlug, slug)));
    await tx
      .insert(dailyActivity)
      .values({ userId: user.id, day: localDay(now, user.timezone) })
      .onConflictDoNothing();
    if (inserted.length === 0) {
      const [u] = await tx.select({ xp: users.xp }).from(users).where(eq(users.id, user.id));
      return { xpAwarded: 0, totalXp: u!.xp };
    }
    const [u] = await tx
      .update(users)
      .set({ xp: sql`${users.xp} + ${XP_PER_LESSON}` })
      .where(eq(users.id, user.id))
      .returning({ xp: users.xp });
    return { xpAwarded: XP_PER_LESSON, totalXp: u!.xp };
  });
  return { xpAwarded, totalXp, streak: await streakFor(db, user, now) };
}

export async function getProgress(db: Db, user: Learner, now = new Date()) {
  const done = await db.select({ slug: lessonProgress.lessonSlug }).from(lessonProgress).where(eq(lessonProgress.userId, user.id));
  const skips = await db.select({ slug: lessonSkips.lessonSlug }).from(lessonSkips).where(eq(lessonSkips.userId, user.id));
  const completed = done.map((r) => r.slug);
  const completedSet = new Set(completed);
  return {
    completed,
    skipped: skips.map((r) => r.slug).filter((s) => !completedSet.has(s)).sort(),
    streak: await streakFor(db, user, now),
  };
}

/** Replaces the user's skipped set. Completed lessons are never stored as skipped. Returns the stored set. */
export async function setSkips(db: Db, userId: string, slugs: string[]): Promise<string[]> {
  return db.transaction(async (tx) => {
    await tx.delete(lessonSkips).where(eq(lessonSkips.userId, userId));
    const done = new Set(
      (await tx.select({ slug: lessonProgress.lessonSlug }).from(lessonProgress).where(eq(lessonProgress.userId, userId))).map((r) => r.slug),
    );
    const keep = [...new Set(slugs)].filter((s) => !done.has(s)).sort();
    if (keep.length > 0) await tx.insert(lessonSkips).values(keep.map((lessonSlug) => ({ userId, lessonSlug })));
    return keep;
  });
}

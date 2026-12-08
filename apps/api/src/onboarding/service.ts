import { eq } from "drizzle-orm";
import type { OnboardingPut } from "@backstack/shared";
import type { Db } from "../db/index.js";
import { userOnboarding } from "../db/schema.js";

export interface Onboarding {
  goal: string | null;
  goalOther: string | null;
  experience: string | null;
  weeklyTime: string | null;
  startChoice: string | null;
  offeredAt: string;
  completedAt: string | null;
  skippedAt: string | null;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

const toOnboarding = (r: typeof userOnboarding.$inferSelect): Onboarding => ({
  goal: r.goal,
  goalOther: r.goalOther,
  experience: r.experience,
  weeklyTime: r.weeklyTime,
  startChoice: r.startChoice,
  offeredAt: r.offeredAt.toISOString(),
  completedAt: iso(r.completedAt),
  skippedAt: iso(r.skippedAt),
});

export async function getOnboarding(db: Db, userId: string): Promise<Onboarding | null> {
  const [row] = await db.select().from(userOnboarding).where(eq(userOnboarding.userId, userId));
  return row ? toOnboarding(row) : null;
}

/** Records that the questionnaire was shown. Safe to call repeatedly. */
export async function markOffered(db: Db, userId: string) {
  await db.insert(userOnboarding).values({ userId, offeredAt: new Date() }).onConflictDoNothing();
}

/** Overwrites all five answers; unset ones become null. Keeps offeredAt of an existing row. */
export async function saveOnboarding(db: Db, userId: string, input: OnboardingPut): Promise<Onboarding> {
  const now = new Date();
  const answers = {
    goal: input.goal ?? null,
    goalOther: input.goalOther?.trim() || null,
    experience: input.experience ?? null,
    weeklyTime: input.weeklyTime ?? null,
    startChoice: input.startChoice ?? null,
    completedAt: input.status === "completed" ? now : null,
    skippedAt: input.status === "skipped" ? now : null,
    updatedAt: now,
  };
  const [row] = await db
    .insert(userOnboarding)
    .values({ userId, offeredAt: now, ...answers })
    .onConflictDoUpdate({ target: userOnboarding.userId, set: answers })
    .returning();
  return toOnboarding(row!);
}

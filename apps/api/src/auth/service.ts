import argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, lte } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { passwordResets, sessions, userOnboarding, users } from "../db/schema.js";

export const SESSION_TTL_DAYS = 30;
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const hashPassword = (p: string) => argon2.hash(p, { type: argon2.argon2id });

// Verified against when the email is unknown, so timing doesn't reveal which emails exist.
const dummyHash = hashPassword("dummy-password-for-timing");

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  language: string;
  theme: string;
  /** True once an onboarding row exists (offered, completed or skipped). */
  onboarded: boolean;
}

const toPublic = (u: typeof users.$inferSelect, onboarded: boolean): PublicUser => ({
  id: u.id,
  email: u.email,
  displayName: u.displayName,
  timezone: u.timezone,
  language: u.language,
  theme: u.theme,
  onboarded,
});

export class DuplicateEmailError extends Error {}

export async function createSession(db: Db, userId: string, ttlDays = SESSION_TTL_DAYS) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + ttlDays * 86_400_000);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt };
}

export async function register(
  db: Db,
  input: { email: string; password: string; displayName: string; timezone: string },
) {
  const passwordHash = await hashPassword(input.password);
  try {
    const [user] = await db
      .insert(users)
      .values({ email: input.email, passwordHash, displayName: input.displayName, timezone: input.timezone })
      .returning();
    return toPublic(user!, false);
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    if (err.code === "23505" || err.cause?.code === "23505") throw new DuplicateEmailError();
    throw e;
  }
}

export async function verifyLogin(db: Db, email: string, password: string) {
  const [row] = await db
    .select({ user: users, onboardingUserId: userOnboarding.userId })
    .from(users)
    .leftJoin(userOnboarding, eq(userOnboarding.userId, users.id))
    .where(eq(users.email, email))
    .limit(1);
  if (!row) {
    await argon2.verify(await dummyHash, password).catch(() => false);
    return null;
  }
  return (await argon2.verify(row.user.passwordHash, password)) ? toPublic(row.user, row.onboardingUserId !== null) : null;
}

export async function userForToken(db: Db, token: string) {
  const [row] = await db
    .select({ user: users, onboardingUserId: userOnboarding.userId })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(userOnboarding, eq(userOnboarding.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ? toPublic(row.user, row.onboardingUserId !== null) : null;
}

export async function destroySession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function updatePreferences(db: Db, userId: string, prefs: { language?: string; theme?: string }) {
  if (Object.keys(prefs).length > 0) await db.update(users).set(prefs).where(eq(users.id, userId));
  const [row] = await db
    .select({ user: users, onboardingUserId: userOnboarding.userId })
    .from(users)
    .leftJoin(userOnboarding, eq(userOnboarding.userId, users.id))
    .where(eq(users.id, userId));
  return toPublic(row!.user, row!.onboardingUserId !== null);
}

/** Deletes sessions that have expired; they can never be used again. Returns how many. */
export async function deleteExpiredSessions(db: Db, now = new Date()) {
  const deleted = await db.delete(sessions).where(lte(sessions.expiresAt, now)).returning({ id: sessions.id });
  return deleted.length;
}

/**
 * Deletes password reset links that have expired and were created over an hour ago. Expired rows
 * from the last hour are kept because they still count towards the hourly per-user cap. Returns how many.
 */
export async function deleteExpiredResets(db: Db, now = new Date()) {
  const capWindowStart = new Date(now.getTime() - 60 * 60 * 1000);
  const deleted = await db
    .delete(passwordResets)
    .where(and(lt(passwordResets.expiresAt, now), lt(passwordResets.createdAt, capWindowStart)))
    .returning({ id: passwordResets.id });
  return deleted.length;
}

/**
 * Deletes the account if `password` is right. Every other table that belongs to a user references it with
 * ON DELETE CASCADE, so this removes their sessions, progress, Lab computers, passes and runs too.
 */
export async function deleteAccount(db: Db, userId: string, password: string): Promise<boolean> {
  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (!row || !(await argon2.verify(row.passwordHash, password))) return false;
  await db.delete(users).where(eq(users.id, userId));
  return true;
}

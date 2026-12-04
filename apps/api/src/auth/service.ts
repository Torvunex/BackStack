import argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { sessions, users } from "../db/schema.js";

export const SESSION_TTL_DAYS = 30;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const hashPassword = (p: string) => argon2.hash(p, { type: argon2.argon2id });

// Verified against when the email is unknown, so timing doesn't reveal which emails exist.
const dummyHash = hashPassword("dummy-password-for-timing");

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  xp: number;
  language: string;
  theme: string;
}

const toPublic = (u: typeof users.$inferSelect): PublicUser => ({
  id: u.id,
  email: u.email,
  displayName: u.displayName,
  timezone: u.timezone,
  xp: u.xp,
  language: u.language,
  theme: u.theme,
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
    return toPublic(user!);
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    if (err.code === "23505" || err.cause?.code === "23505") throw new DuplicateEmailError();
    throw e;
  }
}

export async function verifyLogin(db: Db, email: string, password: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) {
    await argon2.verify(await dummyHash, password).catch(() => false);
    return null;
  }
  return (await argon2.verify(user.passwordHash, password)) ? toPublic(user) : null;
}

export async function userForToken(db: Db, token: string) {
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ? toPublic(row.user) : null;
}

export async function destroySession(db: Db, token: string) {
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function updatePreferences(db: Db, userId: string, prefs: { language?: string; theme?: string }) {
  if (Object.keys(prefs).length === 0) {
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    return toPublic(u!);
  }
  const [u] = await db.update(users).set(prefs).where(eq(users.id, userId)).returning();
  return toPublic(u!);
}

/** Deletes sessions that have expired; they can never be used again. Returns how many. */
export async function deleteExpiredSessions(db: Db, now = new Date()) {
  const deleted = await db.delete(sessions).where(lte(sessions.expiresAt, now)).returning({ id: sessions.id });
  return deleted.length;
}

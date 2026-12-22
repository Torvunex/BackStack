import { randomBytes, randomInt } from "node:crypto";
import { and, count, desc, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import type { Db } from "../db/index.js";
import { labDevices, labLinkCodes, labPasses, labRuns, type RunCheck } from "../db/schema.js";
import { hashToken } from "../auth/service.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const LINK_CODE_TTL_MS = 10 * 60_000;
export const LINK_POLL_INTERVAL_SECONDS = 2;
export const MAX_LINKS_PER_HOUR = 5;

/** Uppercase, with spaces and dashes removed, so `abcd efgh` matches `ABCD-EFGH`. */
export const normalizeUserCode = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();

const newUserCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const formatUserCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

export async function startLink(db: Db, deviceName: string) {
  // Codes are short-lived; drop stale ones as we go so the table stays small.
  await db.delete(labLinkCodes).where(lt(labLinkCodes.expiresAt, new Date(Date.now() - 60 * 60_000)));
  const deviceCode = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
  for (let attempt = 0; attempt < 5; attempt++) {
    const userCode = newUserCode();
    const inserted = await db
      .insert(labLinkCodes)
      .values({ deviceCodeHash: hashToken(deviceCode), userCode, deviceName, expiresAt })
      .onConflictDoNothing({ target: labLinkCodes.userCode })
      .returning({ userCode: labLinkCodes.userCode });
    if (inserted.length > 0) {
      return { deviceCode, userCode: formatUserCode(userCode), expiresAt: expiresAt.toISOString(), interval: LINK_POLL_INTERVAL_SECONDS };
    }
  }
  throw new Error("Could not allocate a link code");
}

export type ConfirmResult =
  | { ok: true; deviceName: string }
  | { ok: false; reason: "not_found" | "expired" | "used" | "too_many" };

export type LookupResult = { ok: true; deviceName: string } | { ok: false; reason: "not_found" | "expired" | "used" };

async function waitingCode(db: Db, rawCode: string) {
  const [row] = await db.select().from(labLinkCodes).where(eq(labLinkCodes.userCode, normalizeUserCode(rawCode))).limit(1);
  if (!row) return { ok: false, reason: "not_found" } as const;
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" } as const;
  if (row.userId) return { ok: false, reason: "used" } as const;
  return { ok: true, row } as const;
}

/** Names the computer waiting with this code, so the learner can check it is theirs before linking. Links nothing. */
export async function lookupLink(db: Db, rawCode: string): Promise<LookupResult> {
  const found = await waitingCode(db, rawCode);
  return found.ok ? { ok: true, deviceName: found.row.deviceName } : found;
}

export async function confirmLink(db: Db, userId: string, rawCode: string): Promise<ConfirmResult> {
  const found = await waitingCode(db, rawCode);
  if (!found.ok) return found;
  const { row } = found;

  const hourAgo = new Date(Date.now() - 60 * 60_000);
  const [{ n }] = await db
    .select({ n: count() })
    .from(labDevices)
    .where(and(eq(labDevices.userId, userId), gt(labDevices.createdAt, hourAgo)));
  if (n >= MAX_LINKS_PER_HOUR) return { ok: false, reason: "too_many" };

  // Only one confirmation can win if two arrive together.
  const claimed = await db
    .update(labLinkCodes)
    .set({ userId })
    .where(and(eq(labLinkCodes.deviceCodeHash, row.deviceCodeHash), isNull(labLinkCodes.userId), gt(labLinkCodes.expiresAt, new Date())))
    .returning({ deviceName: labLinkCodes.deviceName });
  if (claimed.length === 0) return { ok: false, reason: "used" };
  return { ok: true, deviceName: claimed[0]!.deviceName };
}

export type TokenResult = { status: "pending" } | { status: "gone" } | { status: "ok"; token: string };

export async function exchangeDeviceCode(db: Db, deviceCode: string): Promise<TokenResult> {
  const hash = hashToken(deviceCode);
  const [row] = await db.select().from(labLinkCodes).where(eq(labLinkCodes.deviceCodeHash, hash)).limit(1);
  if (!row || row.expiresAt.getTime() <= Date.now()) return { status: "gone" };
  if (!row.userId) return { status: "pending" };

  const token = randomBytes(32).toString("hex");
  return db.transaction(async (tx) => {
    // Deleting first makes the exchange work once, even if two polls race.
    const removed = await tx.delete(labLinkCodes).where(eq(labLinkCodes.deviceCodeHash, hash)).returning({ userId: labLinkCodes.userId });
    if (removed.length === 0 || !removed[0]!.userId) return { status: "gone" } as const;
    await tx.insert(labDevices).values({ userId: removed[0]!.userId, tokenHash: hashToken(token), name: row.deviceName });
    return { status: "ok", token } as const;
  });
}

export async function listDevices(db: Db, userId: string) {
  const rows = await db.select().from(labDevices).where(eq(labDevices.userId, userId)).orderBy(desc(labDevices.createdAt));
  return rows.map((d) => ({ id: d.id, name: d.name, createdAt: d.createdAt.toISOString(), lastUsedAt: d.lastUsedAt?.toISOString() ?? null }));
}

export async function deleteDevice(db: Db, userId: string, id: string) {
  const removed = await db.delete(labDevices).where(and(eq(labDevices.id, id), eq(labDevices.userId, userId))).returning({ id: labDevices.id });
  return removed.length > 0;
}

/** The account and computer a device token belongs to; marks the computer as just used. Null when unlinked. */
export async function deviceForToken(db: Db, token: string): Promise<{ userId: string; deviceId: string } | null> {
  const [row] = await db
    .update(labDevices)
    .set({ lastUsedAt: new Date() })
    .where(eq(labDevices.tokenHash, hashToken(token)))
    .returning({ userId: labDevices.userId, deviceId: labDevices.id });
  return row ?? null;
}

/** Saves a pass. `first` is true only the first time this account passes this challenge. */
export async function savePass(db: Db, userId: string, challenge: string, version: number) {
  const inserted = await db
    .insert(labPasses)
    .values({ userId, challenge, version, source: "local" })
    .onConflictDoNothing()
    .returning({ challenge: labPasses.challenge });
  if (inserted.length > 0) return { first: true };
  await db
    .update(labPasses)
    .set({ version }) // passed_at stays the date of the first pass
    .where(and(eq(labPasses.userId, userId), eq(labPasses.challenge, challenge), lt(labPasses.version, version)));
  return { first: false };
}

export async function listPasses(db: Db, userId: string) {
  const rows = await db.select().from(labPasses).where(eq(labPasses.userId, userId)).orderBy(labPasses.challenge);
  return rows.map((p) => ({ challenge: p.challenge, version: p.version, passedAt: p.passedAt.toISOString() }));
}

export type RunStatus = "running" | "passed" | "failed" | "stopped";
export type { RunCheck };

/** A run that says "running" but has not been updated for this long was closed without finishing. */
export const RUN_STALE_MS = 120_000;

/**
 * Saves the latest state of a run, replacing the learner's previous run of this challenge.
 * A run is starting when it is "running" with no checks yet; only then does `startedAt` restart.
 */
export async function saveRun(
  db: Db,
  run: { userId: string; deviceId: string; challenge: string; version: number; status: RunStatus; checks: RunCheck[] },
): Promise<void> {
  const now = new Date();
  const starting = run.status === "running" && run.checks.length === 0;
  await db
    .insert(labRuns)
    .values({ ...run, startedAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: [labRuns.userId, labRuns.challenge],
      set: { deviceId: run.deviceId, version: run.version, status: run.status, checks: run.checks, updatedAt: now, ...(starting ? { startedAt: now } : {}) },
    });
}

/** The learner's latest run of a challenge, or null. A stale "running" run is reported as "stopped". */
export async function getRun(db: Db, userId: string, challenge: string) {
  const [row] = await db
    .select({
      status: labRuns.status,
      checks: labRuns.checks,
      startedAt: labRuns.startedAt,
      updatedAt: labRuns.updatedAt,
      deviceName: labDevices.name,
    })
    .from(labRuns)
    .innerJoin(labDevices, eq(labDevices.id, labRuns.deviceId))
    .where(and(eq(labRuns.userId, userId), eq(labRuns.challenge, challenge)))
    .limit(1);
  if (!row) return null;
  const stale = row.status === "running" && Date.now() - row.updatedAt.getTime() > RUN_STALE_MS;
  return {
    status: (stale ? "stopped" : row.status) as RunStatus,
    checks: row.checks,
    deviceName: row.deviceName,
    startedAt: row.startedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** How recent the run behind a pass must be. */
export const PASS_RUN_MAX_AGE_MS = 10 * 60_000;

/**
 * True when this computer recently reported a complete run of this challenge version with every check passing.
 * Passes are self-reported by the learner's computer; this only stops a pass sent with no run behind it.
 */
export async function hasCompleteRun(
  db: Db,
  run: { userId: string; deviceId: string; challenge: string; version: number; stepNames: readonly string[] },
): Promise<boolean> {
  const [row] = await db
    .select({ checks: labRuns.checks })
    .from(labRuns)
    .where(
      and(
        eq(labRuns.userId, run.userId),
        eq(labRuns.challenge, run.challenge),
        eq(labRuns.deviceId, run.deviceId),
        eq(labRuns.version, run.version),
        inArray(labRuns.status, ["running", "passed"]),
        gt(labRuns.updatedAt, new Date(Date.now() - PASS_RUN_MAX_AGE_MS)),
      ),
    )
    .limit(1);
  if (!row) return false;
  return row.checks.length === run.stepNames.length && row.checks.every((c, i) => c.ok && c.name === run.stepNames[i]);
}

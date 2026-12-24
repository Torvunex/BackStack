import { Router } from "express";
import rateLimit from "express-rate-limit";
import { PgRateLimitStore } from "../db/rateLimitStore.js";
import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { and, count, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { changePasswordSchema, forgotSchema, resetSchema } from "@backstack/shared";
import type { Db } from "../db/index.js";
import { labDevices, passwordResets, sessions, users } from "../db/schema.js";
import { COOKIE, requireUser } from "./middleware.js";
import { rateLimitKey, rateLimitSource } from "./clientIp.js";
import { hashPassword, hashToken } from "./service.js";
import type { Mailer } from "./mailer.js";

const RESET_TTL_MS = 30 * 60_000;
/** Reset emails one address can receive per hour, whoever asks. */
const RESETS_PER_USER_PER_HOUR = 3;

export interface PasswordRouterOptions {
  mailer: Mailer | null;
  webOrigin: string;
  /** Forgot-password requests allowed per visitor per hour. */
  forgotLimit: number;
  /** Password changes allowed per visitor per 15 minutes (same as login). */
  changeLimit: number;
  proxySecret?: string;
}

export function passwordRouter(db: Db, opts: PasswordRouterOptions) {
  const r = Router();
  const { mailer } = opts;

  const forgotLimiter = rateLimit({
    store: new PgRateLimitStore(db, "forgot-password"),
    windowMs: 60 * 60_000,
    limit: opts.forgotLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey(opts.proxySecret),
    message: { error: "Too many requests, try again later" },
  });
  const changeLimiter = rateLimit({
    store: new PgRateLimitStore(db, "change-password"),
    windowMs: 15 * 60_000,
    limit: opts.changeLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey(opts.proxySecret),
    message: { error: "Too many attempts, try again later" },
  });

  r.get("/status", (_req, res) => res.json({ resetAvailable: mailer !== null }));

  r.post(
    "/forgot",
    (_req, res, next) => {
      if (!mailer) return res.status(503).json({ error: "Password reset is temporarily unavailable" });
      next();
    },
    rateLimitSource(opts.proxySecret),
    forgotLimiter,
    async (req, res, next) => {
      const parsed = forgotSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
      try {
        const reset = await db.transaction(async (tx) => {
          // Locking the user row serialises concurrent requests, so the hourly cap holds.
          const [user] = await tx
            .select({ id: users.id, email: users.email })
            .from(users)
            .where(eq(users.email, parsed.data.email))
            .for("update")
            .limit(1);
          if (!user) return null;
          const [recent] = await tx
            .select({ n: count() })
            .from(passwordResets)
            .where(and(eq(passwordResets.userId, user.id), gt(passwordResets.createdAt, sql`now() - interval '1 hour'`)));
          if (recent!.n >= RESETS_PER_USER_PER_HOUR) return null;
          const token = randomBytes(32).toString("base64url");
          await tx
            .insert(passwordResets)
            .values({ userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) });
          return { to: user.email, token };
        });
        // Same answer whether or not the email belongs to anyone.
        res.status(202).json({});
        if (reset) {
          const link = `${opts.webOrigin}/reset-password?token=${reset.token}`;
          sendQuietly(() => mailer!.sendPasswordReset(reset.to, link), reset.token);
        }
      } catch (e) {
        next(e);
      }
    },
  );

  r.post("/reset", async (req, res, next) => {
    const parsed = resetSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
    try {
      const now = new Date();
      // One statement claims the token, so two parallel requests can't both use it.
      const [claimed] = await db
        .update(passwordResets)
        .set({ usedAt: now })
        .where(
          and(
            eq(passwordResets.tokenHash, hashToken(parsed.data.token)),
            isNull(passwordResets.usedAt),
            gt(passwordResets.expiresAt, now),
          ),
        )
        .returning({ userId: passwordResets.userId });
      if (!claimed) return res.status(400).json({ error: "Invalid or expired link" });

      const passwordHash = await hashPassword(parsed.data.password);
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, claimed.userId));
        await tx.delete(sessions).where(eq(sessions.userId, claimed.userId));
        // A linked computer keeps saving passes; unlink them all, as a hijacker may have linked one.
        await tx.delete(labDevices).where(eq(labDevices.userId, claimed.userId));
        await tx
          .update(passwordResets)
          .set({ usedAt: now })
          .where(and(eq(passwordResets.userId, claimed.userId), isNull(passwordResets.usedAt)));
      });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  r.post("/change", rateLimitSource(opts.proxySecret), changeLimiter, requireUser(db), async (req, res, next) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
    try {
      const userId = req.user!.id;
      const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId));
      if (!row || !(await argon2.verify(row.passwordHash, parsed.data.currentPassword))) {
        return res.status(400).json({ error: "Wrong current password" });
      }
      const passwordHash = await hashPassword(parsed.data.newPassword);
      // requireUser has already checked this cookie is a live session for this user.
      const currentTokenHash = hashToken(req.cookies[COOKIE] as string);
      await db.transaction(async (tx) => {
        await tx.update(users).set({ passwordHash }).where(eq(users.id, userId));
        await tx.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, currentTokenHash)));
        await tx.delete(labDevices).where(eq(labDevices.userId, userId));
        // A reset link requested before the change shouldn't be able to undo it.
        await tx
          .update(passwordResets)
          .set({ usedAt: new Date() })
          .where(and(eq(passwordResets.userId, userId), isNull(passwordResets.usedAt)));
      });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  return r;
}

/** Runs a send after the response; a failure is logged (with the token redacted) and never reaches the client. */
function sendQuietly(send: () => Promise<void>, token: string) {
  const log = (e: unknown) => {
    const detail = e instanceof Error ? `${e.name}: ${e.message}` : "unknown error";
    console.error("Password reset email failed:", detail.replaceAll(token, "[redacted]"));
  };
  try {
    send().catch(log);
  } catch (e) {
    log(e);
  }
}

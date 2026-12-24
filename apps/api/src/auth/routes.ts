import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import { PgRateLimitStore } from "../db/rateLimitStore.js";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { passwordSchema } from "@backstack/shared";
import { COOKIE, requireUser } from "./middleware.js";
import { rateLimitKey, rateLimitSource } from "./clientIp.js";
import { createSession, deleteAccount, updatePreferences, destroySession, DuplicateEmailError, register, verifyLogin } from "./service.js";

const registerBody = z.object({
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(60),
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Invalid timezone"),
});
const prefsBody = z
  .object({ language: z.enum(["en"]), theme: z.enum(["system", "light", "dark"]) })
  .partial()
  .strict();
const loginBody = z.object({ email: z.string().trim().max(254), password: z.string().max(128) });
const deleteBody = z.object({ password: z.string().min(1).max(128) });

export function authRouter(db: Db, opts: { secure: boolean; loginLimit: number; loginAccountLimit: number; registerLimit: number; proxySecret?: string }) {
  const r = Router();
  const setCookie = (res: Response, token: string, expiresAt: Date) =>
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: opts.secure, expires: expiresAt, path: "/" });

  const loginLimiter = rateLimit({
    store: new PgRateLimitStore(db, "login"),
    windowMs: 15 * 60_000,
    limit: opts.loginLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey(opts.proxySecret),
    message: { error: "Too many attempts, try again later" },
  });

  // Per IP alone lets many addresses share the guessing on one account, so also cap failures per account.
  // Successful logins don't count, so the owner signing in normally never uses it up.
  const loginAccountLimiter = rateLimit({
    store: new PgRateLimitStore(db, "login-account"),
    windowMs: 15 * 60_000,
    limit: opts.loginAccountLimit,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => {
      const email = (req.body as { email?: unknown } | undefined)?.email;
      return `account:${typeof email === "string" ? email.trim().toLowerCase() : ""}`;
    },
    message: { error: "Too many attempts, try again later" },
  });

  // Each sign-up runs a slow password hash, so cap it per IP.
  const registerLimiter = rateLimit({
    store: new PgRateLimitStore(db, "register"),
    windowMs: 60 * 60_000,
    limit: opts.registerLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey(opts.proxySecret),
    message: { error: "Too many sign-ups, try again later" },
  });

  r.post("/register", rateLimitSource(opts.proxySecret), registerLimiter, async (req, res, next) => {
    const parsed = registerBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input", issues: parsed.error.issues });
    try {
      const user = await register(db, parsed.data);
      const { token, expiresAt } = await createSession(db, user.id);
      setCookie(res, token, expiresAt);
      res.status(201).json({ user });
    } catch (e) {
      if (e instanceof DuplicateEmailError) return res.status(409).json({ error: "Email already registered" });
      next(e);
    }
  });

  r.post("/login", rateLimitSource(opts.proxySecret), loginLimiter, loginAccountLimiter, async (req, res, next) => {
    const parsed = loginBody.safeParse(req.body);
    const fail = () => res.status(401).json({ error: "Invalid email or password" });
    if (!parsed.success) return fail();
    try {
      const user = await verifyLogin(db, parsed.data.email, parsed.data.password);
      if (!user) return fail();
      const { token, expiresAt } = await createSession(db, user.id);
      setCookie(res, token, expiresAt);
      res.json({ user });
    } catch (e) {
      next(e);
    }
  });

  r.post("/logout", async (req, res, next) => {
    try {
      const token = req.cookies?.[COOKIE];
      if (typeof token === "string") await destroySession(db, token);
      res.clearCookie(COOKIE, { path: "/" });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  r.get("/me", requireUser(db), (req, res) => res.json({ user: req.user }));

  // Deleting asks for the password again, so a stolen session alone can't do it; limited like sign-in against guessing.
  const deleteLimiter = rateLimit({
    store: new PgRateLimitStore(db, "delete-account"),
    windowMs: 15 * 60_000,
    limit: opts.loginLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: rateLimitKey(opts.proxySecret),
    message: { error: "Too many attempts, try again later" },
  });
  r.post("/delete", rateLimitSource(opts.proxySecret), deleteLimiter, requireUser(db), async (req, res, next) => {
    const parsed = deleteBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Enter your password" });
    try {
      if (!(await deleteAccount(db, req.user!.id, parsed.data.password))) return res.status(400).json({ error: "Wrong password" });
      res.clearCookie(COOKIE, { path: "/" });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  r.patch("/preferences", requireUser(db), async (req, res, next) => {
    const parsed = prefsBody.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid preferences" });
    try {
      res.json({ user: await updatePreferences(db, req.user!.id, parsed.data) });
    } catch (e) {
      next(e);
    }
  });

  return r;
}

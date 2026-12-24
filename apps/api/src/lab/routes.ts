import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { PgRateLimitStore } from "../db/rateLimitStore.js";
import { z } from "zod";
import { challenges } from "@backstack/challenges";
import type { Db } from "../db/index.js";
import { requireUser } from "../auth/middleware.js";
import { rateLimitKey, rateLimitSource } from "../auth/clientIp.js";
import { confirmLink, deleteDevice, deviceForToken, exchangeDeviceCode, getRun, hasCompleteRun, listDevices, listPasses, lookupLink, savePass, saveRun, startLink } from "./service.js";

export interface LabRouterOpts {
  proxySecret?: string;
  /** Link codes a visitor may start per hour. */
  startLimit: number;
  /** Token polls a visitor may make per minute. */
  tokenLimit: number;
  /** Pass saves a visitor may make per minute. */
  passLimit: number;
  /** Link confirmations a signed-in user may make per 10 minutes. */
  confirmLimit: number;
  /** Run updates a visitor may make per minute. */
  runLimit: number;
}

const startBody = z.object({ deviceName: z.string().min(1).max(60) });
const tokenBody = z.object({ deviceCode: z.string().min(1).max(200) });
const confirmBody = z.object({ userCode: z.string().min(1).max(40) });
const passBody = z.object({ challenge: z.string().max(100), version: z.number().int().min(1) });

const challengeBySlug = new Map(challenges.map((c) => [c.slug, c]));
const MAX_MESSAGE = 300;
const runBody = z.object({
  version: z.number().int().min(1),
  status: z.enum(["running", "passed", "failed", "stopped"]),
  checks: z
    .array(
      z.object({
        name: z.string().max(200),
        ok: z.boolean(),
        // Cut, not refused: a long message is still a real result.
        message: z
          .string()
          .max(2000)
          // Postgres jsonb refuses NUL and lone surrogates: clean them, and cut by characters so an emoji is never split.
          .transform((m) => Array.from(m.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")).slice(0, MAX_MESSAGE).join("")),
      }),
    )
    .max(30),
});
const CODE_EXPIRED = "This code has expired. Run the command again.";
const NOT_LINKED = "This computer is no longer linked. Run the command again to link it.";
// Passes are self-reported; this only refuses one sent with no run behind it (or by a CLI too old to report its run first).
const NO_RUN = "No finished run of this challenge from this computer reached BackStack. Run the check again with the latest version: npx backstack-lab@latest";

export function labRouter(db: Db, opts: LabRouterOpts) {
  const r = Router();
  const limiter = (name: string, windowMs: number, limit: number, error: string) =>
    rateLimit({ store: new PgRateLimitStore(db, name), windowMs, limit, standardHeaders: true, legacyHeaders: false, keyGenerator: rateLimitKey(opts.proxySecret), message: { error } });
  const startLimiter = limiter("lab-start", 60 * 60_000, opts.startLimit, "Too many link requests, try again later");
  const tokenLimiter = limiter("lab-token", 60_000, opts.tokenLimit, "Too many requests, slow down");
  const passLimiter = limiter("lab-pass", 60_000, opts.passLimit, "Too many requests, slow down");
  const runLimiter = limiter("lab-run", 60_000, opts.runLimit, "Too many requests, slow down");
  // Keyed on the signed-in user, so it must run after the `user` middleware.
  const confirmLimiter = rateLimit({
    store: new PgRateLimitStore(db, "lab-confirm"),
    windowMs: 10 * 60_000,
    limit: opts.confirmLimit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user!.id,
    message: { error: "Too many attempts, try again in a few minutes" },
  });
  const source = rateLimitSource(opts.proxySecret);
  const user = requireUser(db);
  const invalid = (res: Response) => res.status(400).json({ error: "Invalid input" });

  r.post("/link/start", source, startLimiter, async (req, res, next) => {
    const parsed = startBody.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    try {
      res.status(201).json(await startLink(db, parsed.data.deviceName));
    } catch (e) {
      next(e);
    }
  });

  r.post("/link/token", source, tokenLimiter, async (req, res, next) => {
    const parsed = tokenBody.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    try {
      const result = await exchangeDeviceCode(db, parsed.data.deviceCode);
      if (result.status === "pending") return res.status(202).json({ status: "pending" });
      if (result.status === "gone") return res.status(410).json({ error: CODE_EXPIRED });
      res.status(200).json({ token: result.token });
    } catch (e) {
      next(e);
    }
  });

  const linkFailure = (res: Response, reason: "not_found" | "expired" | "used" | "too_many") => {
    switch (reason) {
      case "not_found":
        return res.status(404).json({ error: "No computer is waiting with this code." });
      case "expired":
        return res.status(410).json({ error: CODE_EXPIRED });
      case "used":
        return res.status(409).json({ error: "This code has already been used." });
      case "too_many":
        return res.status(429).json({ error: "Too many computers linked in the last hour. Try again later." });
    }
  };

  // Shows which computer is waiting before anything is linked. Shares the confirm limit, so it can't widen code guessing.
  r.post("/link/lookup", user, confirmLimiter, async (req, res, next) => {
    const parsed = confirmBody.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    try {
      const result = await lookupLink(db, parsed.data.userCode);
      if (result.ok) return res.status(200).json({ deviceName: result.deviceName });
      linkFailure(res, result.reason);
    } catch (e) {
      next(e);
    }
  });

  r.post("/link/confirm", user, confirmLimiter, async (req, res, next) => {
    const parsed = confirmBody.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    try {
      const result = await confirmLink(db, req.user!.id, parsed.data.userCode);
      if (result.ok) return res.status(200).json({ deviceName: result.deviceName });
      linkFailure(res, result.reason);
    } catch (e) {
      next(e);
    }
  });

  r.get("/devices", user, async (req, res, next) => {
    try {
      res.json({ devices: await listDevices(db, req.user!.id) });
    } catch (e) {
      next(e);
    }
  });

  r.delete("/devices/:id", user, async (req, res, next) => {
    const id = z.uuid().safeParse(req.params.id);
    if (!id.success) return res.status(404).json({ error: "Not found" });
    try {
      const removed = await deleteDevice(db, req.user!.id, id.data);
      if (!removed) return res.status(404).json({ error: "Not found" });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  const bearer = (req: Request) => /^Bearer +(\S+)$/i.exec(req.get("authorization") ?? "")?.[1] ?? null;

  r.post("/passes", source, passLimiter, async (req, res, next) => {
    try {
      const token = bearer(req);
      const device = token ? await deviceForToken(db, token) : null;
      if (!device) return res.status(401).json({ error: NOT_LINKED });
      const parsed = passBody.safeParse(req.body);
      const challenge = parsed.success ? challengeBySlug.get(parsed.data.challenge) : undefined;
      if (!parsed.success || !challenge || parsed.data.version > challenge.version) return invalid(res);
      const stepNames = challenge.steps.map((s) => s.name);
      const ran = await hasCompleteRun(db, { ...device, challenge: challenge.slug, version: parsed.data.version, stepNames });
      if (!ran) return res.status(409).json({ error: NO_RUN });
      const { first } = await savePass(db, device.userId, challenge.slug, parsed.data.version);
      res.status(first ? 201 : 200).json({ first });
    } catch (e) {
      next(e);
    }
  });

  r.get("/passes", user, async (req, res, next) => {
    try {
      res.json({ passes: await listPasses(db, req.user!.id) });
    } catch (e) {
      next(e);
    }
  });

  // The learner's computer reports a run as it goes; the challenge page reads it back.
  r.put("/runs/:challenge", source, runLimiter, async (req, res, next) => {
    try {
      const token = bearer(req);
      const device = token ? await deviceForToken(db, token) : null;
      if (!device) return res.status(401).json({ error: NOT_LINKED });
      const challenge = challengeBySlug.get(String(req.params.challenge));
      const parsed = runBody.safeParse(req.body);
      if (!challenge || !parsed.success) return invalid(res);
      const { version, status, checks } = parsed.data;
      const inOrder = checks.length <= challenge.steps.length && checks.every((c, i) => c.name === challenge.steps[i]!.name);
      if (version > challenge.version || !inOrder) return invalid(res);
      await saveRun(db, { userId: device.userId, deviceId: device.deviceId, challenge: challenge.slug, version, status, checks });
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  r.get("/runs/:challenge", user, async (req, res, next) => {
    const slug = String(req.params.challenge);
    if (!challengeBySlug.has(slug)) return res.status(404).json({ error: "Not found" });
    try {
      // `now` lets the page judge a run's age by this clock, not the learner's.
      res.json({ run: await getRun(db, req.user!.id, slug), now: new Date().toISOString() });
    } catch (e) {
      next(e);
    }
  });

  return r;
}

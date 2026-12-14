import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { challenges } from "@backstack/challenges";
import type { Db } from "../db/index.js";
import { requireUser } from "../auth/middleware.js";
import { rateLimitKey, rateLimitSource } from "../auth/clientIp.js";
import { confirmLink, deleteDevice, exchangeDeviceCode, listDevices, listPasses, savePass, startLink, userForDeviceToken } from "./service.js";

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
}

const startBody = z.object({ deviceName: z.string().min(1).max(60) });
const tokenBody = z.object({ deviceCode: z.string().min(1).max(200) });
const confirmBody = z.object({ userCode: z.string().min(1).max(40) });
const passBody = z.object({ challenge: z.string().max(100), version: z.number().int().min(1) });

const challengeVersions = new Map(challenges.map((c) => [c.slug, c.version]));
const CODE_EXPIRED = "This code has expired. Run the command again.";
const NOT_LINKED = "This computer is no longer linked. Run the command again to link it.";

export function labRouter(db: Db, opts: LabRouterOpts) {
  const r = Router();
  const limiter = (windowMs: number, limit: number, error: string) =>
    rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, keyGenerator: rateLimitKey(opts.proxySecret), message: { error } });
  const startLimiter = limiter(60 * 60_000, opts.startLimit, "Too many link requests, try again later");
  const tokenLimiter = limiter(60_000, opts.tokenLimit, "Too many requests, slow down");
  const passLimiter = limiter(60_000, opts.passLimit, "Too many requests, slow down");
  // Keyed on the signed-in user, so it must run after the `user` middleware.
  const confirmLimiter = rateLimit({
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

  r.post("/link/confirm", user, confirmLimiter, async (req, res, next) => {
    const parsed = confirmBody.safeParse(req.body);
    if (!parsed.success) return invalid(res);
    try {
      const result = await confirmLink(db, req.user!.id, parsed.data.userCode);
      if (result.ok) return res.status(200).json({ deviceName: result.deviceName });
      switch (result.reason) {
        case "not_found":
          return res.status(404).json({ error: "No computer is waiting with this code." });
        case "expired":
          return res.status(410).json({ error: CODE_EXPIRED });
        case "used":
          return res.status(409).json({ error: "This code has already been used." });
        case "too_many":
          return res.status(429).json({ error: "Too many computers linked in the last hour. Try again later." });
      }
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
      const userId = token ? await userForDeviceToken(db, token) : null;
      if (!userId) return res.status(401).json({ error: NOT_LINKED });
      const parsed = passBody.safeParse(req.body);
      const current = parsed.success ? challengeVersions.get(parsed.data.challenge) : undefined;
      if (!parsed.success || current === undefined || parsed.data.version > current) return invalid(res);
      const { first } = await savePass(db, userId, parsed.data.challenge, parsed.data.version);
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

  return r;
}

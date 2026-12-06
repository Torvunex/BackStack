import { Router } from "express";
import { onboardingPutSchema } from "@backstack/shared";
import type { Db } from "../db/index.js";
import { requireUser } from "../auth/middleware.js";
import { getOnboarding, markOffered, saveOnboarding } from "./service.js";

export function onboardingRouter(db: Db) {
  const r = Router();
  r.use(requireUser(db));

  r.get("/", async (req, res, next) => {
    try {
      res.json({ onboarding: await getOnboarding(db, req.user!.id) });
    } catch (e) {
      next(e);
    }
  });

  r.post("/offered", async (req, res, next) => {
    try {
      await markOffered(db, req.user!.id);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });

  r.put("/", async (req, res, next) => {
    const parsed = onboardingPutSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input", issues: parsed.error.issues });
    try {
      res.json({ onboarding: await saveOnboarding(db, req.user!.id, parsed.data) });
    } catch (e) {
      next(e);
    }
  });

  return r;
}

import { Router } from "express";
import { trackPutSchema } from "@backstack/shared";
import type { Db } from "../db/index.js";
import { requireUser } from "../auth/middleware.js";
import { getTrack, setTrack } from "./service.js";

export function tracksRouter(db: Db) {
  const r = Router();
  r.use(requireUser(db));

  r.get("/me", async (req, res, next) => {
    try {
      res.json({ track: await getTrack(db, req.user!.id) });
    } catch (e) {
      next(e);
    }
  });

  r.put("/me", async (req, res, next) => {
    const parsed = trackPutSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid input" });
    try {
      res.json({ track: await setTrack(db, req.user!.id, parsed.data.track) });
    } catch (e) {
      next(e);
    }
  });

  return r;
}

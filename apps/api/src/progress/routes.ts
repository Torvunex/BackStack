import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { requireUser } from "../auth/middleware.js";
import { skipsPutSchema, TRACK_PREFIX } from "@backstack/shared";
import { completeLesson, getProgress, setSkips } from "./service.js";

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);

/** `lessonSlugs`: the real lessons; anything else gets 404 so progress only records real lessons. */
export function progressRouter(db: Db, lessonSlugs?: ReadonlySet<string>) {
  const r = Router();
  r.use(requireUser(db));

  r.post("/lessons/:slug/complete", async (req, res, next) => {
    const slug = slugSchema.safeParse(req.params.slug);
    if (!slug.success) return res.status(400).json({ error: "Invalid lesson slug" });
    if (lessonSlugs && !lessonSlugs.has(slug.data)) return res.status(404).json({ error: "Unknown lesson" });
    try {
      res.json(await completeLesson(db, req.user!, slug.data));
    } catch (e) {
      next(e);
    }
  });

  r.get("/", async (req, res, next) => {
    try {
      res.json(await getProgress(db, req.user!));
    } catch (e) {
      next(e);
    }
  });

  r.put("/skips", async (req, res, next) => {
    const body = skipsPutSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "Invalid request" });
    const { scope, slugs } = body.data;
    const inScope = (s: string) => s.startsWith(TRACK_PREFIX) === (scope === "track");
    if (slugs.some((s) => !inScope(s) || (lessonSlugs && !lessonSlugs.has(s)))) return res.status(400).json({ error: "Unknown lesson" });
    try {
      res.json({ skipped: await setSkips(db, req.user!.id, slugs, scope) });
    } catch (e) {
      next(e);
    }
  });

  return r;
}

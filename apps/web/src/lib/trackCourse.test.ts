import { describe, expect, it } from "vitest";
import type { LessonMeta, TrackLessonMeta } from "@backstack/shared";
import type { Progress } from "./session";
import {
  SECTION_KEYS,
  asTrackProgress,
  continueTarget,
  foundationOnly,
  toSkipRows,
  trackHref,
  trackKey,
  trackLessonCount,
  trackMinutes,
} from "./trackCourse";

const lessons: LessonMeta[] = [1, 2, 3].map((n) => ({
  slug: `f${n}`,
  order: n,
  title: { en: `Foundations ${n}` },
  summary: "",
  estimatedMinutes: 5,
}));
const section = [1, 1, 2] as const;
const trackLessons: TrackLessonMeta[] = [1, 2, 3].map((n) => ({
  slug: `t${n}`,
  order: n,
  title: { en: `Track ${n}` },
  summary: "",
  estimatedMinutes: 30,
  section: section[n - 1],
  quiz: [],
}));
const progress = (completed: string[], skipped: string[] = []): Progress => ({ completed, skipped, streak: 0 });
const args = (track: "node" | "python" | null, p: Progress | null) => ({ lessons, trackLessons, track, progress: p });

describe("continueTarget", () => {
  it("without a track, goes to the next Foundations lesson", () => {
    expect(continueTarget(args(null, progress(["f1"])))).toEqual({ href: "/learn/f2", title: "Foundations 2" });
  });
  it("with a track but Foundations unfinished and no track lesson done, stays in Foundations", () => {
    expect(continueTarget(args("node", progress(["f1"])))).toEqual({ href: "/learn/f2", title: "Foundations 2" });
  });
  it("with a track and Foundations completed or skipped, starts the track", () => {
    expect(continueTarget(args("node", progress(["f1", "f2"], ["f3"])))).toEqual({ href: "/learn/track/t1", title: "Track 1" });
  });
  it("with a track and a track lesson done, goes to the next track lesson", () => {
    expect(continueTarget(args("node", progress(["f1", "track-t1"])))).toEqual({ href: "/learn/track/t2", title: "Track 2" });
  });
  it("is null when everything is finished", () => {
    expect(continueTarget(args("node", progress(["f1", "f2", "f3", "track-t1", "track-t2", "track-t3"])))).toBeNull();
    expect(continueTarget(args(null, progress(["f1", "f2", "f3"])))).toBeNull();
  });
  it("with the track finished but Foundations not, goes back to Foundations", () => {
    expect(continueTarget(args("node", progress(["f1", "track-t1", "track-t2", "track-t3"])))).toEqual({ href: "/learn/f2", title: "Foundations 2" });
  });
  it("with no track lessons, stays in Foundations, then is null", () => {
    expect(continueTarget({ ...args("node", progress(["f1", "f2"])), trackLessons: [] })).toEqual({ href: "/learn/f3", title: "Foundations 3" });
    expect(continueTarget({ ...args("node", progress(["f1", "f2", "f3"])), trackLessons: [] })).toBeNull();
  });
  it("ignores completed track slugs that match no lesson", () => {
    expect(continueTarget(args("node", progress(["f1", "track-gone"])))).toEqual({ href: "/learn/f2", title: "Foundations 2" });
  });
  it("is null without progress", () => {
    expect(continueTarget(args("node", null))).toBeNull();
  });
});

describe("track helpers", () => {
  it("builds keys and hrefs", () => {
    expect(trackKey("04-x")).toBe("track-04-x");
    expect(trackHref("04-x")).toBe("/learn/track/04-x");
  });
  it("asTrackProgress prefixes the slugs", () => {
    expect(asTrackProgress(trackLessons).map((l) => l.slug)).toEqual(["track-t1", "track-t2", "track-t3"]);
  });
  it("foundationOnly drops track slugs from both lists", () => {
    expect(foundationOnly({ completed: ["f1", "track-t1"], skipped: ["track-t2", "f2"], streak: 3 })).toEqual({
      completed: ["f1"],
      skipped: ["f2"],
      streak: 3,
    });
  });
  it("trackLessonCount counts only completed track lessons that exist", () => {
    expect(trackLessonCount(progress(["track-t1", "track-gone", "f1"]), trackLessons)).toBe(1);
    expect(trackLessonCount(null, trackLessons)).toBe(0);
  });
  it("trackMinutes sums the estimates", () => {
    expect(trackMinutes(trackLessons)).toBe(90);
  });
  it("has a key for each of the eight sections", () => {
    expect(Object.values(SECTION_KEYS)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `track.section${n}`));
  });
});

describe("toSkipRows", () => {
  const secret: TrackLessonMeta = {
    slug: "04-your-first-server",
    order: 4,
    title: { en: "Your first server" },
    summary: "Start one.",
    estimatedMinutes: 30,
    section: 1,
    challenges: ["SECRET-challenge"],
    quiz: [
      { q: "SECRET question?", options: ["SECRET a", "SECRET b"], answer: 1, why: "SECRET why" },
      { q: "Two?", options: ["a", "b"], answer: 0, why: "w" },
    ],
  };

  it("keeps only what a skip row shows, so no quiz answers reach the client", () => {
    const rows = toSkipRows(asTrackProgress([secret]));
    expect(rows).toEqual([{ slug: "track-04-your-first-server", title: { en: "Your first server" }, summary: "Start one." }]);
    expect(Object.keys(rows[0]).sort()).toEqual(["slug", "summary", "title"]);
    expect(JSON.stringify(rows)).not.toContain("SECRET");
  });

  it("narrows Foundations lessons the same way", () => {
    const rows = toSkipRows([{ ...lessons[0], videoId: "v1" }]);
    expect(rows).toEqual([{ slug: "f1", title: { en: "Foundations 1" }, summary: "" }]);
  });
});

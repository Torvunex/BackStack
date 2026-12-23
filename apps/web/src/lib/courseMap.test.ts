import { describe, expect, it } from "vitest";
import type { TrackLessonMeta } from "@backstack/shared";
import { openStageId, stageSummaries } from "./courseMap";

const foundations = [
  { slug: "welcome", order: 0 },
  { slug: "internet", order: 1 },
  { slug: "http", order: 2 },
];
const track = [
  { slug: "first-server", order: 1, section: 1 },
  { slug: "routes", order: 2, section: 1 },
  { slug: "docker", order: 18, section: 7 },
] as TrackLessonMeta[];

const progress = (completed: string[], skipped: string[] = []) => ({ completed, skipped });

describe("stageSummaries", () => {
  it("lists Foundations (without the welcome) then each track section that has lessons, with done counts", () => {
    const stages = stageSummaries(foundations, track, progress(["welcome", "internet", "track-first-server"], ["http"]));
    expect(stages).toEqual([
      { id: "foundations", section: 0, done: 2, total: 2 },
      { id: "section-1", section: 1, done: 1, total: 2 },
      { id: "section-7", section: 7, done: 0, total: 1 },
    ]);
  });

  it("counts nothing without progress", () => {
    expect(stageSummaries(foundations, track, null).map((s) => s.done)).toEqual([0, 0, 0]);
  });

  it("ignores progress for lessons that no longer exist", () => {
    expect(stageSummaries(foundations, track, progress(["gone", "track-gone"]))[0].done).toBe(0);
  });
});

describe("openStageId", () => {
  it("opens the stage that holds the next lesson", () => {
    expect(openStageId(foundations, track, progress(["welcome"]))).toBe("foundations");
    expect(openStageId(foundations, track, progress(["welcome", "internet", "http", "track-first-server", "track-routes"]))).toBe(
      "section-7",
    );
  });

  it("opens Foundations when there is no progress", () => {
    expect(openStageId(foundations, track, null)).toBe("foundations");
  });

  it("opens nothing when every lesson is finished", () => {
    expect(
      openStageId(foundations, track, progress(["welcome", "internet", "http", "track-first-server", "track-docker"], ["track-routes"])),
    ).toBeNull();
  });
});

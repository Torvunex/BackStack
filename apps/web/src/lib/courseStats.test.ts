import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PICKABLE_TRACKS } from "@backstack/shared";
import { challenges } from "@backstack/challenges";
import { defaultContentRoot, listLessons } from "./content";
import { listTrackLessons } from "./tracks";
import { countTryIt, courseStats } from "./courseStats";

describe("countTryIt", () => {
  it("counts each ```tryit block once", () => {
    const mdx = "# Title\n\n```tryit\ntype: pick\n```\n\ntext\n\n```tryit\ntype: sql\n```\n";
    expect(countTryIt(mdx)).toBe(2);
  });

  it("ignores other code blocks and the word in prose", () => {
    expect(countTryIt("Use tryit here.\n\n```js\nconst tryit = 1;\n```\n")).toBe(0);
  });

  it("counts blocks written with Windows line endings", () => {
    expect(countTryIt("text\r\n```tryit\r\ntype: pick\r\n```\r\n")).toBe(1);
  });
});

describe("courseStats", () => {
  it("counts the real course, so the home page numbers follow the content", async () => {
    const root = defaultContentRoot();
    const [lessons, trackLessons, stats] = await Promise.all([listLessons(root), listTrackLessons(root), courseStats(root)]);
    let tryIt = 0;
    for (const l of lessons) tryIt += countTryIt(await readFile(path.join(root, "foundation", l.slug, "en.mdx"), "utf8"));

    expect(stats).toEqual({
      languages: PICKABLE_TRACKS.length,
      foundationLessons: lessons.filter((l) => l.order > 0).length,
      trackLessons: trackLessons.length,
      challenges: challenges.length,
      tryIt,
    });
    expect(stats.tryIt).toBeGreaterThan(0);
    // The welcome is "Start here", not one of the numbered Foundations lessons.
    expect(stats.foundationLessons).toBe(lessons.length - 1);
  });
});

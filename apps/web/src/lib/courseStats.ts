import path from "node:path";
import { PICKABLE_TRACKS } from "@backstack/shared";
import { challenges } from "@backstack/challenges";
import { numberedCount } from "./course";
import { defaultContentRoot, listLessons, readIfExists } from "./content";
import { listTrackLessons } from "./tracks";

/** The live numbers on the home page's rolling windows. */
export interface CourseStats {
  languages: number;
  foundationLessons: number;
  trackLessons: number;
  challenges: number;
  tryIt: number;
}

/** How many ```tryit exercise blocks a lesson file has. */
export function countTryIt(mdx: string): number {
  return mdx.match(/^```tryit[ \t]*\r?$/gm)?.length ?? 0;
}

/** Counted from the content folders and the challenge list, so the numbers grow with the course. */
export async function courseStats(root = defaultContentRoot()): Promise<CourseStats> {
  const [lessons, trackLessons] = await Promise.all([listLessons(root), listTrackLessons(root)]);
  const files = await Promise.all(lessons.map((l) => readIfExists(path.join(root, "foundation", l.slug, "en.mdx"))));
  return {
    languages: PICKABLE_TRACKS.length,
    foundationLessons: numberedCount(lessons), // the welcome is "Start here", not counted
    trackLessons: trackLessons.length,
    challenges: challenges.length,
    tryIt: files.reduce((sum, raw) => sum + (raw ? countTryIt(raw) : 0), 0),
  };
}

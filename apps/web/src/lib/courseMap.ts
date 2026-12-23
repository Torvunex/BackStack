import type { TrackLessonMeta } from "@backstack/shared";
import { nextUp, numbered } from "./course";
import { asTrackProgress } from "./trackCourse";

type Ordered = { slug: string; order: number };
type Finished = { completed: string[]; skipped: string[] } | null;

/** One stop on the course map: Foundations (section 0) or a track section. */
export interface Stage {
  id: string;
  section: number;
  done: number;
  total: number;
}

const finishedSet = (progress: Finished) => new Set(progress ? [...progress.completed, ...progress.skipped] : []);
const sectionId = (n: number) => (n === 0 ? "foundations" : `section-${n}`);

/** Foundations (its numbered lessons, without the welcome), then every track section that has
 *  lessons. A lesson counts once completed or skipped. */
export function stageSummaries(foundations: Ordered[], track: TrackLessonMeta[], progress: Finished): Stage[] {
  const finished = finishedSet(progress);
  const count = (slugs: string[]) => slugs.filter((s) => finished.has(s)).length;
  const keyed = asTrackProgress(track);
  const sections = [...new Set(keyed.map((l) => l.section))].sort((a, b) => a - b);
  return [
    { id: sectionId(0), section: 0, done: count(numbered(foundations).map((l) => l.slug)), total: numbered(foundations).length },
    ...sections.map((n) => {
      const slugs = keyed.filter((l) => l.section === n).map((l) => l.slug);
      return { id: sectionId(n), section: n, done: count(slugs), total: slugs.length };
    }),
  ];
}

/** The stage that holds the next lesson: Foundations first, then the track. Null when all is finished. */
export function openStageId(foundations: Ordered[], track: TrackLessonMeta[], progress: Finished): string | null {
  if (!progress) return sectionId(0);
  if (nextUp(foundations, progress.completed, progress.skipped)) return sectionId(0);
  const next = nextUp(asTrackProgress(track), progress.completed, progress.skipped);
  return next ? sectionId(next.section) : null;
}

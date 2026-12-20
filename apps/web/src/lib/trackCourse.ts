import { TRACK_PREFIX, type LessonMeta, type Track, type TrackLessonMeta } from "@backstack/shared";
import { nextUp } from "./course";
import type { Progress } from "./session";

export const trackKey = (slug: string) => `${TRACK_PREFIX}${slug}`;
export const trackHref = (slug: string) => `/learn/track/${slug}`;

/** The track lessons with progress slugs (`track-<slug>`), for `nextUp` and `rowStates`. */
export const asTrackProgress = (lessons: TrackLessonMeta[]): TrackLessonMeta[] =>
  lessons.map((l) => ({ ...l, slug: trackKey(l.slug) }));

/** What a skip-list row shows. Only this crosses to the client SkipMode, so track quiz answers never do. */
export type SkipRow = Pick<LessonMeta, "slug" | "title" | "summary">;

export const toSkipRows = (lessons: SkipRow[]): SkipRow[] =>
  lessons.map(({ slug, title, summary }) => ({ slug, title: { en: title.en }, summary }));

const isFoundation = (slug: string) => !slug.startsWith(TRACK_PREFIX);

/** Progress with the track lessons removed, so Foundations counts and rows ignore them. */
export const foundationOnly = (progress: Progress): Progress => ({
  ...progress,
  completed: progress.completed.filter(isFoundation),
  skipped: progress.skipped.filter(isFoundation),
});

/** Completed Foundations lessons that still exist in the content. */
export function foundationDone(progress: Progress | null, lessons: { slug: string }[]): number {
  if (!progress) return 0;
  const slugs = new Set(lessons.map((l) => l.slug));
  return foundationOnly(progress).completed.filter((s) => slugs.has(s)).length;
}

/** Completed track lessons that still exist in the content. */
export function trackLessonCount(progress: Progress | null, lessons: TrackLessonMeta[]): number {
  if (!progress) return 0;
  const keys = new Set(lessons.map((l) => trackKey(l.slug)));
  return progress.completed.filter((s) => keys.has(s)).length;
}

export const trackMinutes = (lessons: TrackLessonMeta[]) => lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0);

export const SECTION_KEYS: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, string> = {
  1: "track.section1",
  2: "track.section2",
  3: "track.section3",
  4: "track.section4",
  5: "track.section5",
  6: "track.section6",
  7: "track.section7",
  8: "track.section8",
};

/**
 * Where Continue goes. With a track chosen, once Foundations is finished (every lesson completed or
 * skipped) or any track lesson is done, it is the next track lesson; otherwise the next Foundations lesson.
 */
export function continueTarget({
  lessons,
  trackLessons,
  track,
  progress,
}: {
  lessons: { slug: string; order: number; title: { en: string } }[];
  trackLessons: TrackLessonMeta[];
  track: Track | null;
  progress: Progress | null;
}): { href: string; title: string } | null {
  if (!progress) return null;
  const foundation = nextUp(lessons, progress.completed, progress.skipped);
  const trackStarted = trackLessonCount(progress, trackLessons) > 0;
  if (track && (!foundation || trackStarted)) {
    const next = nextUp(asTrackProgress(trackLessons), progress.completed, progress.skipped);
    if (next) return { href: trackHref(next.slug.slice(TRACK_PREFIX.length)), title: next.title.en };
  }
  return foundation ? { href: `/learn/${foundation.slug}`, title: foundation.title.en } : null;
}

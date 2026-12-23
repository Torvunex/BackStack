import type { LessonMeta } from "@backstack/shared";

/** The least a list needs: Foundations and track lessons both fit. */
type Ordered = { slug: string; order: number };

export const courseMinutes = (lessons: LessonMeta[]) => lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0);

/** Lessons that get a number: the welcome (order 0) is "Start here", the rest are 1 to 10. */
export const numbered = <T extends Ordered>(lessons: T[]): T[] => lessons.filter((l) => l.order > 0);
/** How many Foundations lessons the site counts everywhere ("of 10"). */
export const numberedCount = (lessons: Ordered[]) => numbered(lessons).length;

/** Round to the nearest 10 minutes (79 -> 80). */
export const roundedMinutes = (n: number) => Math.round(n / 10) * 10;

const byOrder = <T extends Ordered>(lessons: T[]) => [...lessons].sort((a, b) => a.order - b.order);

/** First lesson, in order, that is neither completed nor skipped. */
export function nextUp<T extends Ordered>(lessons: T[], completed: string[], skipped: string[]): T | null {
  const finished = new Set([...completed, ...skipped]);
  return byOrder(lessons).find((l) => !finished.has(l.slug)) ?? null;
}

/** A lesson's status in a course list. */
export type RowState = "done" | "skipped" | "next" | "todo";

/** Each lesson's status for the lesson lists (/learn and the landing page). No progress = everything "todo". */
export function rowStates(
  lessons: Ordered[],
  progress: { completed: string[]; skipped: string[] } | null,
): (slug: string) => RowState {
  if (!progress) return () => "todo";
  const done = new Set(progress.completed);
  const skipped = new Set(progress.skipped);
  const next = nextUp(lessons, progress.completed, progress.skipped);
  return (slug) => (done.has(slug) ? "done" : skipped.has(slug) ? "skipped" : next?.slug === slug ? "next" : "todo");
}

export function nextInOrder<T extends Ordered>(lessons: T[], slug: string): T | null {
  const sorted = byOrder(lessons);
  const i = sorted.findIndex((l) => l.slug === slug);
  return i === -1 ? null : (sorted[i + 1] ?? null);
}

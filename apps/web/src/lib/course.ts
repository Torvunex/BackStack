import type { LessonMeta } from "@backstack/shared";

export const courseMinutes = (lessons: LessonMeta[]) => lessons.reduce((sum, l) => sum + l.estimatedMinutes, 0);

/** Round to the nearest 10 minutes (79 -> 80). */
export const roundedMinutes = (n: number) => Math.round(n / 10) * 10;

const byOrder = (lessons: LessonMeta[]) => [...lessons].sort((a, b) => a.order - b.order);

/** First lesson, in order, that is neither completed nor skipped. */
export function nextUp(lessons: LessonMeta[], completed: string[], skipped: string[]): LessonMeta | null {
  const finished = new Set([...completed, ...skipped]);
  return byOrder(lessons).find((l) => !finished.has(l.slug)) ?? null;
}

/** A lesson's status in a course list. */
export type RowState = "done" | "skipped" | "next" | "todo";

/** Each lesson's status for the lesson lists (/learn and the landing page). No progress = everything "todo". */
export function rowStates(
  lessons: LessonMeta[],
  progress: { completed: string[]; skipped: string[] } | null,
): (slug: string) => RowState {
  if (!progress) return () => "todo";
  const done = new Set(progress.completed);
  const skipped = new Set(progress.skipped);
  const next = nextUp(lessons, progress.completed, progress.skipped);
  return (slug) => (done.has(slug) ? "done" : skipped.has(slug) ? "skipped" : next?.slug === slug ? "next" : "todo");
}

export function nextInOrder(lessons: LessonMeta[], slug: string): LessonMeta | null {
  const sorted = byOrder(lessons);
  const i = sorted.findIndex((l) => l.slug === slug);
  return i === -1 ? null : (sorted[i + 1] ?? null);
}

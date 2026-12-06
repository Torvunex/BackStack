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

export function nextInOrder(lessons: LessonMeta[], slug: string): LessonMeta | null {
  const sorted = byOrder(lessons);
  const i = sorted.findIndex((l) => l.slug === slug);
  return i === -1 ? null : (sorted[i + 1] ?? null);
}

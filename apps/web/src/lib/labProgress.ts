import { challenges, type Challenge } from "@backstack/challenges";

/** How many of the seven challenges are passed, and the first one still to do (null when all are passed). */
export function labSummary(passed: readonly string[]): { done: number; total: number; next: Challenge | null } {
  const set = new Set(passed);
  return {
    done: challenges.filter((c) => set.has(c.slug)).length,
    total: challenges.length,
    next: challenges.find((c) => !set.has(c.slug)) ?? null,
  };
}

/** The challenges either side of `slug`, in lesson order. */
export function challengeNeighbours(slug: string): { prev: Challenge | null; next: Challenge | null } {
  const i = challenges.findIndex((c) => c.slug === slug);
  if (i < 0) return { prev: null, next: null };
  return { prev: challenges[i - 1] ?? null, next: challenges[i + 1] ?? null };
}

/** "01" for the first challenge, and so on. */
export const challengeNumber = (slug: string) => slug.slice(0, 2);

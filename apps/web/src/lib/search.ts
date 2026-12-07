import type { LessonMeta } from "@backstack/shared";

export type SearchItem = { slug: string; title: string; summary: string };

/** Only what the palette needs, so the client bundle does not carry the whole lesson list. */
export const toSearchItems = (lessons: LessonMeta[]): SearchItem[] =>
  lessons.map((l) => ({ slug: l.slug, title: l.title.en, summary: l.summary }));

/** Case-insensitive substring match on title or summary, keeping course order. A blank query lists everything. */
export function searchLessons(items: SearchItem[], query: string, limit = 8): SearchItem[] {
  const q = query.trim().toLowerCase();
  const hits = q
    ? items.filter((i) => i.title.toLowerCase().includes(q) || i.summary.toLowerCase().includes(q))
    : items;
  return hits.slice(0, limit);
}

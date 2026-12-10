import type { LessonMeta } from "@backstack/shared";
import { toWords, type SearchDoc } from "./searchIndex";

export type SearchItem = { slug: string; title: string; summary: string };
/** A result; `section` is the heading it matched under when only the lesson text matched. */
export type SearchHit = SearchItem & { section?: string };

/** Only what the palette needs, so the client bundle does not carry the whole lesson list. */
export const toSearchItems = (lessons: LessonMeta[]): SearchItem[] =>
  lessons.map((l) => ({ slug: l.slug, title: l.title.en, summary: l.summary }));

/** True when every query word is a prefix of some word in `words`. */
const matchesAll = (query: string[], words: string[]) => query.every((q) => words.some((w) => w.startsWith(q)));

/**
 * Word-prefix search. Title/summary hits come first in course order, then lessons
 * that match only inside one section (with that section's heading). Without `docs`
 * only titles and summaries are searched. A query with no words lists everything.
 */
export function searchLessons(
  items: SearchItem[],
  query: string,
  docs?: SearchDoc[] | null,
  limit = 8,
): SearchHit[] {
  const q = toWords(query);
  if (q.length === 0) return items.slice(0, limit);
  const bySlug = new Map((docs ?? []).map((d) => [d.slug, d]));
  const direct: SearchHit[] = [];
  const inText: SearchHit[] = [];
  for (const item of items) {
    if (matchesAll(q, toWords(`${item.title} ${item.summary}`))) {
      direct.push(item);
      continue;
    }
    const section = bySlug.get(item.slug)?.sections.find((s) => matchesAll(q, s.words));
    if (section) inText.push({ ...item, section: section.heading });
  }
  return [...direct, ...inText].slice(0, limit);
}

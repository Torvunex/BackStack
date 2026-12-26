import type { GuideMeta, LessonMeta, TrackLessonMeta } from "@backstack/shared";
import { isFree, loginHref } from "./access";
import { guideHref, guideKey } from "./guideLinks";
import { toWords, type SearchDoc } from "./searchIndex";
import { trackHref, trackKey } from "./trackCourse";

/** `slug` is the progress/search key (`track-…` for track lessons); `href` is where the result goes. */
export type SearchItem = { slug: string; title: string; summary: string; href: string; kind?: "guide" };
/** A result; `section` is the heading it matched under when only the lesson text matched. */
export type SearchHit = SearchItem & { section?: string };

/** Only what the palette needs, so the client bundle does not carry the whole lesson list. */
export const toSearchItems = (lessons: LessonMeta[]): SearchItem[] =>
  lessons.map((l) => ({ slug: l.slug, title: l.title.en, summary: l.summary, href: `/learn/${l.slug}` }));

export const toTrackSearchItems = (lessons: TrackLessonMeta[]): SearchItem[] =>
  lessons.map((l) => ({ slug: trackKey(l.slug), title: l.title.en, summary: l.summary, href: trackHref(l.slug) }));

export const toGuideSearchItems = (guides: GuideMeta[]): SearchItem[] =>
  guides.map((g) => ({ slug: guideKey(g.slug), title: g.title.en, summary: g.summary, href: guideHref(g.slug), kind: "guide" }));

/** Where a result goes: signed-out visitors are sent to sign in first, except on free lessons and guides. */
export const searchHref = (item: SearchItem, signedOut: boolean): string =>
  signedOut && !isFree(item.slug) && !item.href.startsWith("/guides/") ? loginHref(item.href) : item.href;

/** True when every query word is a prefix of some word in `words`. */
const matchesAll = (query: string[], words: string[]) => query.every((q) => words.some((w) => w.startsWith(q)));

/**
 * How strongly a lesson's text matches, for lessons whose title and summary do not.
 * A section headed by the words counts most, then query words in the title, then
 * each section that holds every word. 0 means no section holds them all.
 */
function textMatch(query: string[], item: SearchItem, doc: SearchDoc | undefined): { score: number; section: string } | null {
  const sections = (doc?.sections ?? []).filter((s) => matchesAll(query, s.words));
  if (sections.length === 0) return null;
  const headed = sections.find((s) => s.heading !== "" && matchesAll(query, toWords(s.heading)));
  const titleWords = toWords(item.title);
  const inTitle = query.filter((q) => titleWords.some((w) => w.startsWith(q))).length;
  return { score: (headed ? 100 : 0) + inTitle * 10 + Math.min(sections.length, 9), section: (headed ?? sections[0]).heading };
}

/**
 * Word-prefix search. Title/summary hits come first in course order, then lessons
 * that match only inside their text, strongest first (see textMatch) and in course
 * order between equals, each with the heading it matched under. Without `docs`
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
  const inText: { hit: SearchHit; score: number }[] = [];
  for (const item of items) {
    if (matchesAll(q, toWords(`${item.title} ${item.summary}`))) {
      direct.push(item);
      continue;
    }
    const m = textMatch(q, item, bySlug.get(item.slug));
    if (m) inText.push({ hit: { ...item, section: m.section }, score: m.score });
  }
  // Array.prototype.sort is stable, so equal scores keep course order.
  inText.sort((a, b) => b.score - a.score);
  return [...direct, ...inText.map((t) => t.hit)].slice(0, limit);
}

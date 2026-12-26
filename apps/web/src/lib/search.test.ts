import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import { getLesson, listLessons } from "./content";
import { searchHref, searchLessons, toGuideSearchItems, toSearchItems, toTrackSearchItems, type SearchItem } from "./search";
import { getTrackLesson, listTrackLessons } from "./tracks";
import { trackKey } from "./trackCourse";
import { buildSearchIndex, type SearchDoc } from "./searchIndex";

const items: SearchItem[] = Array.from({ length: 11 }, (_, i) => ({
  slug: `l${i}`,
  title: i === 6 ? "JSON" : `Lesson ${i}`,
  summary: i === 6 ? "The text format almost every API uses" : `About topic ${i}`,
  href: `/learn/l${i}`,
}));

const lessonMeta: LessonMeta = {
  slug: "l1",
  order: 1,
  title: { en: "One" },
  summary: "s",
  videoId: "v",
  estimatedMinutes: 5,
};

async function repo(): Promise<{ items: SearchItem[]; docs: SearchDoc[] }> {
  const metas = await listLessons();
  const lessons = (await Promise.all(metas.map((m) => getLesson(m.slug, "en")))).filter((l) => l !== null);
  return { items: toSearchItems(metas), docs: buildSearchIndex(lessons) };
}

async function trackRepo(): Promise<{ items: SearchItem[]; docs: SearchDoc[] }> {
  const metas = await listTrackLessons();
  const lessons = (await Promise.all(metas.map((m) => getTrackLesson(m.slug)))).filter((l) => l !== null);
  const docs = buildSearchIndex(lessons.map((l) => ({ meta: { ...l.meta, slug: trackKey(l.meta.slug) }, source: l.source })));
  return { items: toTrackSearchItems(metas), docs };
}

describe("searchLessons", () => {
  it("matches title or summary, case-insensitively, in course order", () => {
    expect(searchLessons(items, "json").map((i) => i.slug)).toEqual(["l6"]);
    expect(searchLessons(items, "API USES").map((i) => i.slug)).toEqual(["l6"]);
  });
  it("matches when every query word is a word prefix", () => {
    expect(searchLessons(items, "form js").map((i) => i.slug)).toEqual(["l6"]);
    expect(searchLessons(items, "son")).toEqual([]);
  });
  it("treats an empty or spaces-only query as everything, capped at 8", () => {
    expect(searchLessons(items, "   ")).toHaveLength(8);
    expect(searchLessons(items, "")[0].slug).toBe("l0");
  });
  it("treats punctuation-only queries as empty and never throws", async () => {
    const { items: real, docs } = await repo();
    for (const q of ["(", ".*", "?!", "   "]) {
      expect(() => searchLessons(real, q, docs)).not.toThrow();
      expect(searchLessons(real, q, docs)).toEqual(real.slice(0, 8));
    }
  });
  it("finds words inside lesson sections and names the section", async () => {
    const { items: real, docs } = await repo();
    const hits = searchLessons(real, "cookie", docs);
    const auth = hits.find((h) => h.slug === "08-authentication-and-sessions");
    expect(auth?.section).toBeTruthy();
    expect(hits.map((h) => h.slug)).toContain("04-status-codes-and-headers");
  });
  it("searches only titles and summaries when there is no search file", async () => {
    const { items: real } = await repo();
    expect(() => searchLessons(real, "cookie", null)).not.toThrow();
    expect(searchLessons(real, "cookie", null).every((h) => h.section === undefined)).toBe(true);
    const http = searchLessons(real, "http", null);
    expect(http.length).toBeGreaterThan(0);
    expect(http.every((h) => h.section === undefined)).toBe(true);
  });
  it("lists title and summary matches before section-only matches", async () => {
    const { items: real, docs } = await repo();
    const hits = searchLessons(real, "http", docs);
    const firstSection = hits.findIndex((h) => h.section !== undefined);
    expect(hits.some((h) => h.title.toLowerCase().includes("http"))).toBe(true);
    expect(firstSection).toBeGreaterThan(0);
    expect(hits.slice(firstSection).every((h) => h.section !== undefined)).toBe(true);
    expect(hits.slice(0, firstSection).every((h) => h.section === undefined)).toBe(true);
  });
  it("toSearchItems keeps only slug, title, summary and href", () => {
    const [item] = toSearchItems([lessonMeta]);
    expect(Object.keys(item).sort()).toEqual(["href", "slug", "summary", "title"]);
    expect(item.href).toBe("/learn/l1");
  });
});

describe("order of lessons that match only in their text", () => {
  // Five lessons whose titles and summaries never match, so only their text decides.
  const plain: SearchItem[] = ["a", "b", "c", "d", "e"].map((slug) => ({ slug, title: `Lesson ${slug}`, summary: "", href: `/learn/${slug}` }));
  const doc = (slug: string, ...sections: [string, string][]): SearchDoc => ({ slug, sections: sections.map(([heading, words]) => ({ heading, words: words.split(" ") })) });
  const order = (items: SearchItem[], q: string, docs: SearchDoc[]) => searchLessons(items, q, docs).map((h) => h.slug);

  it("puts a lesson with a section about the words before one that only mentions them", () => {
    const docs = [doc("a", ["Steps", "run redis here"]), doc("b", ["Using redis", "using redis cache"])];
    expect(order(plain, "redis", docs)).toEqual(["b", "a"]);
  });

  it("puts a lesson that uses the words in several sections before one that uses them once", () => {
    const docs = [doc("a", ["Steps", "cache it"]), doc("b", ["One", "cache"], ["Two", "cache"], ["Three", "cache"])];
    expect(order(plain, "cache", docs)).toEqual(["b", "a"]);
  });

  it("puts a lesson whose title has some of the words before one whose title has none", () => {
    const titled = plain.map((i) => (i.slug === "b" ? { ...i, title: "Caching with Redis" } : i));
    const docs = [doc("a", ["Steps", "redis cache"]), doc("b", ["", "redis cache"])];
    expect(order(titled, "redis cache", docs)).toEqual(["b", "a"]);
  });

  it("keeps course order between equally strong matches", () => {
    const docs = ["a", "b", "c"].map((slug) => doc(slug, ["Steps", "queue"]));
    expect(order(plain, "queue", docs)).toEqual(["a", "b", "c"]);
  });

  it("names the section whose heading matched, not just the first that mentions the words", () => {
    const docs = [doc("a", ["Steps", "redis"], ["Redis in short", "redis"])];
    expect(searchLessons(plain, "redis", docs)[0].section).toBe("Redis in short");
  });

  it("finds the Redis lesson ahead of lessons that only run Redis in a step", async () => {
    const found = await repo();
    const track = await trackRepo();
    const hits = searchLessons([...found.items, ...track.items], "redis cache", [...found.docs, ...track.docs], 50).map((h) => h.slug);
    expect(hits.indexOf("track-20-caching-with-redis")).toBeGreaterThanOrEqual(0);
    expect(hits.indexOf("track-20-caching-with-redis")).toBeLessThan(hits.indexOf("track-18-run-your-api-in-docker"));
  });
});

describe("track lessons in search", () => {
  it("finds a track lesson by a word in its text, linking to the track page", async () => {
    const found = await repo();
    const track = await trackRepo();
    const hits = searchLessons([...found.items, ...track.items], "zod", [...found.docs, ...track.docs], 20);
    const hit = hits.find((h) => h.slug.startsWith("track-"));
    expect(hit?.href.startsWith("/learn/track/")).toBe(true);
  });
  it("still lists Foundations lessons first for a shared word", async () => {
    const found = await repo();
    const track = await trackRepo();
    const hits = searchLessons([...found.items, ...track.items], "cookie", [...found.docs, ...track.docs], 20);
    expect(hits[0].slug.startsWith("track-")).toBe(false);
    expect(hits.map((h) => h.slug)).toContain("04-status-codes-and-headers");
  });
  it("toTrackSearchItems keys by track-<slug> and links to the track page", () => {
    const [item] = toTrackSearchItems([{ ...lessonMeta, slug: "04-x", section: 2, quiz: [] } as never]);
    expect(item).toEqual({ slug: "track-04-x", title: "One", summary: "s", href: "/learn/track/04-x" });
  });
  it("the index for a track doc is keyed track-… and holds only single words", async () => {
    const { docs } = await trackRepo();
    expect(docs.length).toBeGreaterThan(0);
    for (const d of docs) {
      expect(d.slug.startsWith("track-")).toBe(true);
      for (const s of d.sections) for (const w of s.words) expect(w).not.toContain(" ");
    }
  });
});

describe("searchHref", () => {
  const base = { title: "t", summary: "s" };
  it("links a guide straight to its page, signed out too", () => {
    const [item] = toGuideSearchItems([{ slug: "requests", title: { en: "Requests" }, summary: "s", group: "basics", order: 1, related: [] }]);
    expect(item).toEqual({ slug: "guide-requests", title: "Requests", summary: "s", href: "/guides/requests", kind: "guide" });
    expect(searchHref(item, true)).toBe("/guides/requests");
  });
  it("sends signed-out visitors to sign in, keeping the track page as next", () => {
    const item = { ...base, slug: "track-04-x", href: "/learn/track/04-x" };
    expect(searchHref(item, true)).toBe("/login?next=%2Flearn%2Ftrack%2F04-x");
    expect(searchHref(item, false)).toBe("/learn/track/04-x");
  });
  it("leaves the free lesson open to signed-out visitors", () => {
    expect(searchHref({ ...base, slug: "00-welcome", href: "/learn/00-welcome" }, true)).toBe("/learn/00-welcome");
  });
});

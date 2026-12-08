import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import { getLesson, listLessons } from "./content";
import { searchLessons, toSearchItems, type SearchItem } from "./search";
import { buildSearchIndex, type SearchDoc } from "./searchIndex";

const items: SearchItem[] = Array.from({ length: 11 }, (_, i) => ({
  slug: `l${i}`,
  title: i === 6 ? "JSON" : `Lesson ${i}`,
  summary: i === 6 ? "The text format almost every API uses" : `About topic ${i}`,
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
  it("toSearchItems keeps only slug, title and summary", () => {
    expect(Object.keys(toSearchItems([lessonMeta])[0]).sort()).toEqual(["slug", "summary", "title"]);
  });
});

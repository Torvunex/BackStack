import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import { searchLessons, toSearchItems, type SearchItem } from "./search";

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

describe("searchLessons", () => {
  it("matches title or summary, case-insensitively, in course order", () => {
    expect(searchLessons(items, "json").map((i) => i.slug)).toEqual(["l6"]);
    expect(searchLessons(items, "API USES").map((i) => i.slug)).toEqual(["l6"]);
  });
  it("treats an empty or spaces-only query as everything, capped at 8", () => {
    expect(searchLessons(items, "   ")).toHaveLength(8);
    expect(searchLessons(items, "")[0].slug).toBe("l0");
  });
  it("treats special characters literally and never throws", () => {
    expect(() => searchLessons(items, "(.*")).not.toThrow();
    expect(searchLessons(items, "(.*")).toEqual([]);
  });
  it("toSearchItems keeps only slug, title and summary", () => {
    expect(Object.keys(toSearchItems([lessonMeta])[0]).sort()).toEqual(["slug", "summary", "title"]);
  });
});

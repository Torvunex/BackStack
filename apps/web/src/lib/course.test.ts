import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import { courseMinutes, nextInOrder, nextUp, roundedMinutes } from "./course";

const lesson = (slug: string, order: number, estimatedMinutes = 10) =>
  ({ slug, order, title: { en: slug }, summary: "", estimatedMinutes }) as LessonMeta;
const lessons = [lesson("a", 1, 5), lesson("b", 2, 20), lesson("c", 3, 54)];

describe("course", () => {
  it("sums minutes", () => expect(courseMinutes(lessons)).toBe(79));
  it("rounds to the nearest 10", () => {
    expect(roundedMinutes(79)).toBe(80);
    expect(roundedMinutes(74)).toBe(70);
  });
  it("nextUp skips completed and skipped lessons", () => {
    expect(nextUp(lessons, ["a"], ["b"])?.slug).toBe("c");
    expect(nextUp(lessons, [], [])?.slug).toBe("a");
  });
  it("nextUp is null when everything is done or skipped", () => {
    expect(nextUp(lessons, ["a", "b"], ["c"])).toBeNull();
  });
  it("nextInOrder returns the following lesson or null", () => {
    expect(nextInOrder(lessons, "a")?.slug).toBe("b");
    expect(nextInOrder(lessons, "c")).toBeNull();
    expect(nextInOrder(lessons, "zzz")).toBeNull();
  });
});

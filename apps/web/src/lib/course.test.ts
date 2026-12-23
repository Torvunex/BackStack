import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import { courseMinutes, nextInOrder, nextUp, numbered, numberedCount, roundedMinutes, rowStates } from "./course";

const lesson = (slug: string, order: number, estimatedMinutes = 10) =>
  ({ slug, order, title: { en: slug }, summary: "", estimatedMinutes }) as LessonMeta;
const lessons = [lesson("a", 1, 5), lesson("b", 2, 20), lesson("c", 3, 54)];

describe("course", () => {
  it("sums minutes", () => expect(courseMinutes(lessons)).toBe(79));
  it("numberedCount leaves out the welcome (order 0)", () => {
    expect(numberedCount([lesson("w", 0), ...lessons])).toBe(3);
    expect(numberedCount(lessons)).toBe(3);
    expect(numbered([lesson("w", 0), ...lessons]).map((l) => l.slug)).toEqual(lessons.map((l) => l.slug));
  });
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

describe("rowStates", () => {
  const four = [...lessons, lesson("d", 4)];
  it("marks every lesson todo when there is no progress", () => {
    const stateOf = rowStates(four, null);
    expect(four.map((l) => stateOf(l.slug))).toEqual(["todo", "todo", "todo", "todo"]);
  });
  it("marks done, skipped and the next-up lesson", () => {
    const stateOf = rowStates(four, { completed: ["a"], skipped: ["b"] });
    expect(four.map((l) => stateOf(l.slug))).toEqual(["done", "skipped", "next", "todo"]);
  });
  it("has no next-up lesson once everything is finished", () => {
    const stateOf = rowStates(four, { completed: ["a", "c", "d"], skipped: ["b"] });
    expect(four.map((l) => stateOf(l.slug))).toEqual(["done", "skipped", "done", "done"]);
  });
});

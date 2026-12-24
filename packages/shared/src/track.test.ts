import { describe, expect, it } from "vitest";
import { PICKABLE_TRACKS, TRACKS, trackLessonMetaSchema, trackPutSchema, type Track } from "./track.ts";

const q = { q: "What?", options: ["a", "b", "c"], answer: 1, why: "Because." };
const valid = {
  slug: "t1-hello",
  order: 1,
  title: { en: "Hello" },
  summary: "s",
  estimatedMinutes: 10,
  section: 1,
  quiz: [q, q],
};

describe("trackLessonMetaSchema", () => {
  it("parses a valid meta", () => {
    expect(trackLessonMetaSchema.safeParse(valid).success).toBe(true);
    expect(trackLessonMetaSchema.safeParse({ ...valid, challenges: ["fizz-buzz"] }).success).toBe(true);
  });
  it("accepts sections 7 and 8", () => {
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 7 }).success).toBe(true);
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 8 }).success).toBe(true);
  });
  it("rejects a section outside 1..8", () => {
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 9 }).success).toBe(false);
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 0 }).success).toBe(false);
  });
  it("rejects a quiz with 1 question", () => {
    expect(trackLessonMetaSchema.safeParse({ ...valid, quiz: [q] }).success).toBe(false);
  });
  it("rejects a question with 5 options", () => {
    const five = { ...q, options: ["a", "b", "c", "d", "e"] };
    expect(trackLessonMetaSchema.safeParse({ ...valid, quiz: [five, q] }).success).toBe(false);
  });
  it("rejects an answer index outside the options", () => {
    expect(trackLessonMetaSchema.safeParse({ ...valid, quiz: [{ ...q, answer: 3 }, q] }).success).toBe(false);
    expect(trackLessonMetaSchema.safeParse({ ...valid, quiz: [{ ...q, answer: -1 }, q] }).success).toBe(false);
  });
  it("rejects an empty challenge slug", () => {
    expect(trackLessonMetaSchema.safeParse({ ...valid, challenges: [""] }).success).toBe(false);
  });
});

describe("trackPutSchema", () => {
  it("accepts only pickable tracks", () => {
    expect(trackPutSchema.safeParse({ track: "node" }).success).toBe(true);
    expect(trackPutSchema.safeParse({ track: "python" }).success).toBe(true);
    expect(trackPutSchema.safeParse({ track: "go" }).success).toBe((PICKABLE_TRACKS as readonly Track[]).includes("go"));
  });
  it("TRACKS lists node, python and go in that order", () => {
    expect(TRACKS).toEqual(["node", "python", "go"]);
  });
  it("rejects a wrongly cased or unknown track", () => {
    expect(trackPutSchema.safeParse({ track: "Node" }).success).toBe(false);
    expect(trackPutSchema.safeParse({ track: "ruby" }).success).toBe(false);
  });
});

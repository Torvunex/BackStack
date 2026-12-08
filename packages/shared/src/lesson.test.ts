import { describe, test, expect } from "vitest";
import { lessonMetaSchema } from "./lesson.ts";

const valid = {
  slug: "http-basics",
  order: 3,
  title: { en: "HTTP basics" },
  summary: "Requests and responses",
  estimatedMinutes: 10,
};

describe("lessonMetaSchema", () => {
  test("accepts valid meta without a video", () => {
    expect(lessonMetaSchema.parse(valid).slug).toBe("http-basics");
  });
  test("accepts an optional videoId", () => {
    const r = lessonMetaSchema.parse({ ...valid, videoId: "abc" });
    expect(r.videoId).toBe("abc");
  });
  test("rejects negative order", () => {
    expect(lessonMetaSchema.safeParse({ ...valid, order: -1 }).success).toBe(false);
  });
  test("rejects missing en title", () => {
    expect(lessonMetaSchema.safeParse({ ...valid, title: { fr: "A" } }).success).toBe(false);
  });
});

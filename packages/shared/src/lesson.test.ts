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
  test("accepts valid meta without bn title or video", () => {
    expect(lessonMetaSchema.parse(valid).slug).toBe("http-basics");
  });
  test("accepts optional bn title and videoId", () => {
    const r = lessonMetaSchema.parse({ ...valid, title: { en: "A", bn: "ক" }, videoId: "abc" });
    expect(r.title.bn).toBe("ক");
  });
  test("rejects negative order", () => {
    expect(lessonMetaSchema.safeParse({ ...valid, order: -1 }).success).toBe(false);
  });
  test("rejects missing en title", () => {
    expect(lessonMetaSchema.safeParse({ ...valid, title: { bn: "ক" } }).success).toBe(false);
  });
});

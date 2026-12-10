import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findContentRoot, loadLessonSlugs } from "./lessons.js";

describe("loadLessonSlugs", () => {
  it("loads the real lessons from the repo's content folder", () => {
    const slugs = loadLessonSlugs(findContentRoot());
    expect(slugs.has("00-welcome")).toBe(true);
    expect(slugs.size).toBeGreaterThanOrEqual(11);
  });

  it("includes track lessons with the track- prefix", () => {
    const slugs = loadLessonSlugs(findContentRoot());
    expect(slugs.has("track-04-your-first-server")).toBe(true);
    expect(slugs.has("00-welcome")).toBe(true);
    expect(slugs.size).toBeGreaterThanOrEqual(28);
  });

  it("a content root without tracks still loads Foundations", () => {
    const root = mkdtempSync(path.join(tmpdir(), "lessons-"));
    mkdirSync(path.join(root, "foundation", "real"), { recursive: true });
    writeFileSync(path.join(root, "foundation", "real", "en.mdx"), "---\n---\n");
    expect([...loadLessonSlugs(root)]).toEqual(["real"]);
  });

  it("only counts folders that have an English lesson file", () => {
    const root = mkdtempSync(path.join(tmpdir(), "lessons-"));
    for (const [slug, file] of [["real", "en.mdx"], ["bn-only", "bn.mdx"], ["empty", null]] as const) {
      mkdirSync(path.join(root, "foundation", slug), { recursive: true });
      if (file) writeFileSync(path.join(root, "foundation", slug, file), "---\n---\n");
    }
    writeFileSync(path.join(root, "foundation", "notes.txt"), "not a lesson");
    expect([...loadLessonSlugs(root)]).toEqual(["real"]);
  });

  it("refuses an empty course", () => {
    const root = mkdtempSync(path.join(tmpdir(), "lessons-"));
    mkdirSync(path.join(root, "foundation"));
    expect(() => loadLessonSlugs(root)).toThrow(/No lessons found/);
  });
});

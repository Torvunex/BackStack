import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { getLesson, listLessons, listLessonsOrEmpty } from "./content";

let root: string;

async function lesson(slug: string, meta: Record<string, unknown> | string, files: Record<string, string> = { en: "Hello" }) {
  const dir = path.join(root, "foundation", slug);
  await mkdir(dir, { recursive: true });
  for (const [lang, body] of Object.entries(files)) {
    const fm =
      typeof meta === "string"
        ? meta
        : `---\n${Object.entries(meta).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n`;
    await writeFile(path.join(dir, `${lang}.mdx`), fm + body);
  }
}
const meta = (slug: string, order: number) => ({
  slug,
  order,
  title: { en: `Title ${slug}` },
  summary: "s",
  estimatedMinutes: 5,
});

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "bs-content-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("listLessonsOrEmpty", () => {
  it("returns the lessons when the content is valid", async () => {
    await lesson("one", meta("one", 1));
    expect((await listLessonsOrEmpty(root)).map((l) => l.slug)).toEqual(["one"]);
  });

  it("logs and returns no lessons instead of throwing on a broken lesson", async () => {
    await lesson("broken", { slug: "broken", order: -1, title: { en: "" }, summary: "s", estimatedMinutes: 5 });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await listLessonsOrEmpty(root)).toEqual([]);
      expect(log).toHaveBeenCalledWith(expect.stringContaining("sidebar"), expect.any(Error));
    } finally {
      log.mockRestore();
    }
  });
});

describe("listLessons", () => {
  it("sorts by order, not by directory name", async () => {
    await lesson("a-first-dir", meta("a-first-dir", 2));
    await lesson("z-last-dir", meta("z-last-dir", 1));
    expect((await listLessons(root)).map((l) => l.slug)).toEqual(["z-last-dir", "a-first-dir"]);
  });

  it("fails with the file path when frontmatter is invalid", async () => {
    await lesson("broken", { slug: "broken", order: -1, title: { en: "" }, summary: "s", estimatedMinutes: 5 });
    await expect(listLessons(root)).rejects.toThrow(/broken.en\.mdx/);
  });

  it("fails when the slug does not match its directory", async () => {
    await lesson("dir-name", meta("other-slug", 1));
    await expect(listLessons(root)).rejects.toThrow(/dir-name.en\.mdx.*slug/);
  });

  it("fails when a lesson has no en file", async () => {
    await lesson("only-bn", meta("only-bn", 1), { bn: "শুধু বাংলা" });
    await expect(listLessons(root)).rejects.toThrow(/only-bn/);
  });

  it("fails on duplicate order values", async () => {
    await lesson("one", meta("one", 1));
    await lesson("two", meta("two", 1));
    await expect(listLessons(root)).rejects.toThrow(/order/);
  });
});

describe("getLesson", () => {
  it("returns the bn text when present", async () => {
    await lesson("l1", meta("l1", 1), { en: "English body", bn: "বাংলা body" });
    const r = await getLesson("l1", "bn", root);
    expect(r?.source.trim()).toBe("বাংলা body");
    expect(r?.usedFallback).toBe(false);
  });

  it("falls back to en with usedFallback when bn.mdx is absent", async () => {
    await lesson("l1", meta("l1", 1), { en: "English body" });
    const r = await getLesson("l1", "bn", root);
    expect(r?.source.trim()).toBe("English body");
    expect(r?.usedFallback).toBe(true);
    expect(r?.meta.slug).toBe("l1");
  });

  it("does not report a fallback for en", async () => {
    await lesson("l1", meta("l1", 1));
    expect((await getLesson("l1", "en", root))?.usedFallback).toBe(false);
  });

  it("returns null for an unknown slug", async () => {
    await lesson("l1", meta("l1", 1));
    expect(await getLesson("nope", "en", root)).toBeNull();
  });

  it("returns null for slugs that try to escape the content directory", async () => {
    await lesson("l1", meta("l1", 1));
    for (const bad of ["../foundation/l1", "..", "l1/../l1", "L1", "a b"]) {
      expect(await getLesson(bad, "en", root)).toBeNull();
    }
  });
});

describe("repository content", () => {
  it("every real lesson validates and has an en file", async () => {
    const lessons = await listLessons();
    expect(lessons.length).toBeGreaterThan(0);
    for (const l of lessons) expect(await getLesson(l.slug, "en")).not.toBeNull();
  });
});

describe("repository content: MDX", () => {
  it("every lesson file compiles as MDX and has a self-check", async () => {
    const { serialize } = await import("next-mdx-remote/serialize");
    const { mdxOptions } = await import("./mdx");
    const lessons = await listLessons();
    for (const l of lessons) {
      for (const lang of ["en", "bn"] as const) {
        const r = await getLesson(l.slug, lang);
        if (!r) throw new Error(`missing lesson ${l.slug}`);
        await expect(serialize(r.source, mdxOptions), `${l.slug}/${lang}`).resolves.toBeTruthy();
      }
    }
  });
  it("lessons after the welcome fixture state a goal and end with a self-check", async () => {
    for (const l of (await listLessons()).filter((x) => x.order > 0)) {
      const r = (await getLesson(l.slug, "en"))!;
      expect(r.source, l.slug).toMatch(/\*\*Goal:\*\*/);
      expect(r.source, l.slug).toMatch(/## Check yourself/);
    }
  });
});

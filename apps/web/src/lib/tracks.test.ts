import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { defaultContentRoot } from "./content";
import { findCodePairProblems, getTrackLesson, listTrackLessons } from "./tracks";

let root: string;

const quiz = [
  { q: "One?", options: ["a", "b"], answer: 0, why: "w" },
  { q: "Two?", options: ["a", "b"], answer: 1, why: "w" },
];
const meta = (slug: string, order: number, section = 1) => ({
  slug,
  order,
  title: { en: `Title ${slug}` },
  summary: "s",
  estimatedMinutes: 10,
  section,
  quiz,
});

async function lesson(slug: string, fm: Record<string, unknown>, body = "Hello") {
  const dir = path.join(root, "tracks", slug);
  await mkdir(dir, { recursive: true });
  const yaml = `---\n${Object.entries(fm).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join("\n")}\n---\n`;
  await writeFile(path.join(dir, "en.mdx"), yaml + body);
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "bs-tracks-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("listTrackLessons", () => {
  it("sorts by order, not by directory name", async () => {
    await lesson("a-dir", meta("a-dir", 2));
    await lesson("z-dir", meta("z-dir", 1));
    expect((await listTrackLessons(root)).map((l) => l.slug)).toEqual(["z-dir", "a-dir"]);
  });
  it("fails with the file path when frontmatter is invalid", async () => {
    await lesson("broken", { ...meta("broken", 1), section: 9 });
    await expect(listTrackLessons(root)).rejects.toThrow(/broken.en\.mdx/);
  });
  it("fails when the slug does not match its directory", async () => {
    await lesson("dir-name", meta("other-slug", 1));
    await expect(listTrackLessons(root)).rejects.toThrow(/dir-name.en\.mdx.*slug/);
  });
  it("fails on duplicate order values", async () => {
    await lesson("one", meta("one", 1));
    await lesson("two", meta("two", 1));
    await expect(listTrackLessons(root)).rejects.toThrow(/order/);
  });
  it("fails when a lesson has no en.mdx", async () => {
    await mkdir(path.join(root, "tracks", "empty"), { recursive: true });
    await expect(listTrackLessons(root)).rejects.toThrow(/empty/);
  });
});

describe("getTrackLesson", () => {
  it("returns meta and body", async () => {
    await lesson("l1", meta("l1", 1), "Body text");
    const r = await getTrackLesson("l1", root);
    expect(r?.meta.slug).toBe("l1");
    expect(r?.source.trim()).toBe("Body text");
  });
  it("returns null for unknown or path-escaping slugs", async () => {
    await lesson("l1", meta("l1", 1));
    for (const bad of ["nope", "../foundation/x", "..", "L1", "a b"]) {
      expect(await getTrackLesson(bad, root)).toBeNull();
    }
  });
});

describe("findCodePairProblems", () => {
  const pair = "<Code node>\n```ts\na\n```\n</Code>\n\n<Code python>\n```py\nb\n```\n</Code>";
  it("accepts a node block followed by a python block", () => {
    expect(findCodePairProblems(pair)).toEqual([]);
  });
  it("reports a node block with no python block", () => {
    const p = findCodePairProblems("text\n<Code node>\n```ts\na\n```\n</Code>\n\nmore text");
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/line 2/);
  });
  it("reports a python block that comes first", () => {
    expect(findCodePairProblems("<Code python>\n```py\nb\n```\n</Code>")).toHaveLength(1);
  });
  it("reports two node blocks then two python blocks", () => {
    const n = "<Code node>\n```ts\na\n```\n</Code>";
    const py = "<Code python>\n```py\nb\n```\n</Code>";
    expect(findCodePairProblems(`${n}\n\n${n}\n\n${py}\n\n${py}`).length).toBeGreaterThan(0);
  });
  it("accepts Only node and rejects unknown Only languages", () => {
    expect(findCodePairProblems("<Only node>\nx\n</Only>")).toEqual([]);
    expect(findCodePairProblems("<Only python>\nx\n</Only>")).toEqual([]);
    expect(findCodePairProblems("<Only ruby>\nx\n</Only>")).toHaveLength(1);
  });
});

describe("repository content", () => {
  let lessons: Awaited<ReturnType<typeof listTrackLessons>> = [];
  const tracksDir = path.join(defaultContentRoot(), "tracks");
  const skip = !existsSync(tracksDir) || !readdirSync(tracksDir, { withFileTypes: true }).some((e) => e.isDirectory());
  beforeEach(async () => {
    if (!skip) lessons = await listTrackLessons();
  });

  it.skipIf(skip)("orders are exactly 1..N with no gaps", () => {
    expect(lessons.map((l) => l.order)).toEqual(lessons.map((_, i) => i + 1));
  });
  it.skipIf(skip)("sections never go down as order goes up", () => {
    for (let i = 1; i < lessons.length; i++) expect(lessons[i].section, lessons[i].slug).toBeGreaterThanOrEqual(lessons[i - 1].section);
  });
  it.skipIf(skip)("every file compiles as MDX, states a goal, ends with Try it, and pairs its code", async () => {
    const { serialize } = await import("next-mdx-remote/serialize");
    const { mdxOptions } = await import("./mdx");
    for (const l of lessons) {
      const r = await getTrackLesson(l.slug);
      if (!r) throw new Error(`missing lesson ${l.slug}`);
      await expect(serialize(r.source, mdxOptions), l.slug).resolves.toBeTruthy();
      expect(r.source, l.slug).toMatch(/\*\*Goal:\*\*/);
      expect(r.source, l.slug).toMatch(/^## Try it\s*$/m);
      expect(findCodePairProblems(r.source), l.slug).toEqual([]);
      expect(r.source, l.slug).toMatch(/<Code node>/);
    }
  });
});

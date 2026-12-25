import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { defaultContentRoot } from "./content";
import { findCodePairProblems, getTrackLesson, listTrackLessons, listTrackLessonsOrEmpty } from "./tracks";
import en from "../messages/en.json";
import { SITE_DESCRIPTION } from "./site";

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

describe("listTrackLessonsOrEmpty", () => {
  it("returns the lessons when the content is valid", async () => {
    await lesson("01-one", meta("01-one", 1));
    expect((await listTrackLessonsOrEmpty(root)).map((l) => l.slug)).toEqual(["01-one"]);
  });

  it("logs and returns no lessons instead of throwing on a broken lesson", async () => {
    await lesson("01-broken", { ...meta("01-broken", 1), quiz: [] });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await listTrackLessonsOrEmpty(root)).toEqual([]);
      expect(log).toHaveBeenCalledWith(expect.stringContaining("track lessons"), expect.any(Error));
    } finally {
      log.mockRestore();
    }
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
    expect(findCodePairProblems("<Only ts>\nx\n</Only>\n<Only js>\ny\n</Only>")).toEqual([]);
    expect(findCodePairProblems("<Only ruby>\nx\n</Only>")).toHaveLength(1);
  });

  const block = (lang: string) => `<Code ${lang}>\n\`\`\`\nx\n\`\`\`\n</Code>`;
  const step = (...langs: string[]) => langs.map(block).join("\n\n");
  const all = ["node", "python", "go"] as const;

  it("accepts node, python and go when go is required or optional", () => {
    expect(findCodePairProblems(step(...all), all)).toEqual([]);
    expect(findCodePairProblems(step(...all))).toEqual([]);
  });
  it("reports blocks out of order once", () => {
    const p = findCodePairProblems(step("node", "go", "python"));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/order.*<Code node>, <Code python>, <Code go>/);
  });
  it("reports a missing go block when go is required", () => {
    const p = findCodePairProblems(step("node", "python"), all);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/line 1: .*followed by a <Code go> block/);
  });
  it("reports a lone go block once", () => {
    expect(findCodePairProblems(step("go"))).toHaveLength(1);
    expect(findCodePairProblems(step("go"), all)).toHaveLength(1);
  });
  it("checks each code step on its own", () => {
    expect(findCodePairProblems(`${step(...all)}\n\ntext\n\n${step(...all)}`, all)).toEqual([]);
    expect(findCodePairProblems(`${step(...all)}\n\ntext\n\n${step("node", "python")}`, all)).toHaveLength(1);
  });
  it("accepts Only go and rejects Only rust", () => {
    expect(findCodePairProblems("<Only go>\nx\n</Only>")).toEqual([]);
    expect(findCodePairProblems("<Only rust>\nx\n</Only>")).toHaveLength(1);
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
      expect(findCodePairProblems(r.source, ["node", "python", "go"]), l.slug).toEqual([]);
      expect(r.source, l.slug).toMatch(/<Code node>/);
    }
  });
});

describe("honest copy: the Lab and the exam are coming soon", () => {
  const tracksDir = path.join(defaultContentRoot(), "tracks");
  const skip = !existsSync(tracksDir) || !readdirSync(tracksDir, { withFileTypes: true }).some((e) => e.isDirectory());
  const builtAsToday = [
    /^#{1,4}\s*Your (first )?challenges?\b/im,
    /\bOpen `[^`]+` in the Lab\b/,
    /\bdo the \*\*\d\d-[a-z-]+\*\* challenge\b/i,
    /\b64 KB\b/,
    /\bThe track ends with an exam\b/,
    /Foundation course/,
  ];

  it.skipIf(skip)("track lessons don't describe the Lab or exam as built", async () => {
    for (const l of await listTrackLessons()) {
      const r = await getTrackLesson(l.slug);
      if (!r) throw new Error(`missing lesson ${l.slug}`);
      for (const re of builtAsToday) expect(r.source, `${l.slug} ${re}`).not.toMatch(re);
    }
  });

  it("home copy says the tracks and the Lab are live and the exam is coming soon", () => {
    expect(en["home.topic3Body"]).not.toMatch(/coming soon|once the tracks open/i);
    expect(en["home.feat3Body"]).not.toMatch(/coming soon|once the tracks open/i);
    expect(en["home.topic4Body"]).toContain("The Lab is open.");
    expect(en["home.topic4Body"]).toContain("Coming soon: a final project exam");
  });

  it("the copy about choosing a track names Go", () => {
    expect(en["home.topic3Body"]).toContain("Node.js, Python or Go");
    expect(en["home.feat3Body"]).toBe("Same lessons in every language. Pick Node.js, Python or Go and switch any time.");
    expect(SITE_DESCRIPTION).toContain("Node, Python or Go");
    const welcome = readFileSync(path.join(defaultContentRoot(), "foundation", "00-welcome", "en.mdx"), "utf8");
    expect(welcome).toContain("**Node.js**, **Python** or **Go**");
  });

  it("the welcome lesson does not call the tracks coming soon", () => {
    const welcome = readFileSync(path.join(defaultContentRoot(), "foundation", "00-welcome", "en.mdx"), "utf8");
    expect(welcome).not.toMatch(/tracks?[^.]*coming soon/i);
  });
});

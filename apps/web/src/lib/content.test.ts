import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import initSqlJs from "sql.js";
import { getLesson, listLessons, listLessonsOrEmpty } from "./content";
import { checkText, modelAnswer, taskCount } from "./tryit/check";
import { parseTryIt } from "./tryit/schema";
import { checkSql, makeEngine } from "./tryit/sql";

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
    await lesson("no-en", meta("no-en", 1), { fr: "Bonjour" });
    await expect(listLessons(root)).rejects.toThrow(/no-en/);
  });

  it("fails on duplicate order values", async () => {
    await lesson("one", meta("one", 1));
    await lesson("two", meta("two", 1));
    await expect(listLessons(root)).rejects.toThrow(/order/);
  });
});

describe("getLesson", () => {
  it("returns the en text and meta", async () => {
    await lesson("l1", meta("l1", 1), { en: "English body" });
    const r = await getLesson("l1", "en", root);
    expect(r?.source.trim()).toBe("English body");
    expect(r?.meta.slug).toBe("l1");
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
      for (const lang of ["en"] as const) {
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

/** The lines between a fence's opening and closing lines, or null when the block has no fence in `langs`. */
function fenceLines(block: string, langs: string[]): string[] | null {
  const lines = block.split(/\r?\n/);
  const open = lines.findIndex((l) => langs.some((lang) => l === "```" + lang));
  if (open === -1) return null;
  const close = lines.findIndex((l, i) => i > open && l === "```");
  return close === -1 ? null : lines.slice(open + 1, close);
}

/** The widest line that reads without sideways scrolling in the lesson column. */
const MAX_CODE_LINE = 72;

function checkRealCode(source: string) {
  const inReal = source.indexOf("## In real code");
  const check = source.indexOf("## Check yourself");
  expect(inReal, "has ## In real code").toBeGreaterThan(-1);
  expect(inReal, "## In real code comes before ## Check yourself").toBeLessThan(check);

  expect(source.match(/<RealCode>/g) ?? [], "one <RealCode>").toHaveLength(1);
  expect(source.match(/<\/RealCode>/g) ?? []).toHaveLength(1);
  const box = source.slice(source.indexOf("<RealCode>"), source.indexOf("</RealCode>"));
  expect(box.match(/<Code\b/g) ?? [], "two <Code> panes").toHaveLength(2);

  const pane = (attr: string) => {
    const m = box.split(`<Code ${attr}>`).slice(1).map((rest) => rest.split("</Code>")[0]);
    expect(m, `one <Code ${attr}>`).toHaveLength(1);
    return m[0];
  };
  for (const [attr, langs] of [["node", ["js", "ts"]], ["python", ["python"]]] as const) {
    const lines = fenceLines(pane(attr), [...langs]);
    expect(lines, `<Code ${attr}> has a ${langs.join("/")} fence`).not.toBeNull();
    expect(lines!.length, `<Code ${attr}> fence length`).toBeGreaterThanOrEqual(5);
    expect(lines!.length, `<Code ${attr}> fence length`).toBeLessThanOrEqual(24);
    const long = lines!.filter((l) => l.length > MAX_CODE_LINE);
    expect(long, `<Code ${attr}> lines over ${MAX_CODE_LINE} characters`).toEqual([]);
  }
}

describe("repository content: In real code", () => {
  const ready = [
    "01-how-the-internet-works",
    "02-client-and-server",
    "03-http-requests-and-responses",
    "04-status-codes-and-headers",
    "05-rest-apis",
    "06-json",
    "07-databases-and-sql-basics",
    "08-authentication-and-sessions",
    "09-caching-basics",
    "10-deploying-a-backend",
  ];

  for (const slug of ready) {
    it(`${slug} ends with an In real code box before the self-check`, async () => {
      const r = await getLesson(slug, "en");
      if (!r) throw new Error(`missing lesson ${slug}`);
      checkRealCode(r.source);
    });
  }

  it("the welcome lesson has no In real code box", async () => {
    const r = (await getLesson("00-welcome", "en"))!;
    expect(r.source).not.toContain("<RealCode>");
  });
});

describe("repository content: the welcome lesson", () => {
  it("is a real lesson: 350-650 words, the four sections and the community note", async () => {
    const r = (await getLesson("00-welcome", "en"))!;
    const words = r.source.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w));
    expect(words.length).toBeGreaterThanOrEqual(350);
    expect(words.length).toBeLessThanOrEqual(650);
    for (const h of ["## What you'll learn", "## How a lesson works", "## What comes next", "## Check yourself"]) {
      // Either line ending: Git may check the file out with CRLF on Windows.
      expect(r.source).toMatch(new RegExp(`\\r?\\n${h}\\r?\\n`));
    }
    expect(r.source).toContain("<CommunityNote />");
  });
  it("estimates 3 or 4 minutes", async () => {
    const r = (await getLesson("00-welcome", "en"))!;
    expect([3, 4]).toContain(r.meta.estimatedMinutes);
  });
});

describe("repository content: Try it", () => {
  const kinds: Record<string, string> = {
    "01-how-the-internet-works": "pick",
    "02-client-and-server": "pick",
    "03-http-requests-and-responses": "request",
    "04-status-codes-and-headers": "pick",
    "05-rest-apis": "route",
    "06-json": "json",
    "07-databases-and-sql-basics": "sql",
    "08-authentication-and-sessions": "cookie",
    "09-caching-basics": "pick",
    "10-deploying-a-backend": "pick",
  };

  for (const [slug, kind] of Object.entries(kinds)) {
    it(`${slug} has one ${kind} Try it box between In real code and Check yourself`, async () => {
      const r = await getLesson(slug, "en");
      if (!r) throw new Error(`missing lesson ${slug}`);
      const src = r.source.replace(/\r\n/g, "\n");
      expect(src.match(/^```tryit$/gm) ?? [], "one tryit fence").toHaveLength(1);
      expect(src.match(/^## Try it$/gm) ?? [], "one Try it heading").toHaveLength(1);
      const real = src.indexOf("## In real code");
      const heading = src.indexOf("## Try it");
      const fence = src.indexOf("```tryit");
      const check = src.indexOf("## Check yourself");
      expect(real).toBeGreaterThan(-1);
      expect(real).toBeLessThan(heading);
      expect(heading).toBeLessThan(fence);
      expect(fence).toBeLessThan(check);

      const open = fence + "```tryit\n".length;
      const body = src.slice(open, src.indexOf("\n```", open));
      expect(body.split(/\r?\n/)).not.toContain("---");
      const spec = parseTryIt(body);
      expect(spec.kind).toBe(kind);

      if (spec.kind === "json") {
        expect(checkText(spec, 0, spec.start).ok, "the broken start is not already right").toBe(false);
        expect(checkText(spec, 0, modelAnswer(spec, 0)).ok).toBe(true);
      } else if (spec.kind === "request" || spec.kind === "route" || spec.kind === "cookie") {
        for (let i = 0; i < taskCount(spec); i++) {
          expect(checkText(spec, i, modelAnswer(spec, i)).ok, `task ${i + 1} model answer`).toBe(true);
        }
      } else if (spec.kind === "sql") {
        const require = createRequire(import.meta.url);
        const wasmBinary = readFileSync(require.resolve("sql.js/dist/sql-wasm.wasm"));
        const engine = makeEngine(await initSqlJs({ wasmBinary: wasmBinary.buffer as ArrayBuffer }));
        spec.tasks.forEach((t, i) => {
          const res = checkSql(spec, i, t.answer, engine);
          expect(res.ok, `task ${i + 1} answer`).toBe(true);
          expect(res.table?.values.length ?? 0, `task ${i + 1} rows`).toBeGreaterThanOrEqual(1);
        });
      }
    });
  }

  it("the welcome lesson has no Try it box", async () => {
    const r = (await getLesson("00-welcome", "en"))!;
    expect(r.source).not.toContain("```tryit");
  });
});

describe("repository content: Lab challenges in the track", () => {
  it("no track lesson still says the Lab is coming", async () => {
    const { listTrackLessons, getTrackLesson } = await import("./tracks");
    for (const l of await listTrackLessons()) {
      const r = (await getTrackLesson(l.slug))!;
      expect(r.source, l.slug).not.toContain("Coming soon");
      expect(r.source, l.slug).not.toContain("When the Lab opens");
      // The exam can still be coming soon; the Lab is open.
      expect(r.source, l.slug).not.toMatch(/\blab\b[^.\n]*coming soon|coming soon[^.\n]*\blab\b/i);
    }
  });
  it("every challenge a lesson names exists, and each Lab link points at a real challenge", async () => {
    const { listTrackLessons, getTrackLesson } = await import("./tracks");
    const { challenges, getChallenge } = await import("@backstack/challenges");
    const named = new Set<string>();
    for (const l of await listTrackLessons()) {
      for (const slug of l.challenges ?? []) {
        expect(getChallenge(slug), `${l.slug} names ${slug}`).toBeDefined();
        named.add(slug);
      }
      const r = (await getTrackLesson(l.slug))!;
      for (const m of r.source.matchAll(/\]\(\/lab\/([^)]+)\)/g)) expect(getChallenge(m[1]), `${l.slug} links /lab/${m[1]}`).toBeDefined();
    }
    expect([...named].sort()).toEqual(challenges.map((c) => c.slug).sort());
  });
});

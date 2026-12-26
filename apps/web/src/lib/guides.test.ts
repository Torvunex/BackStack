import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { Track } from "@backstack/shared";
import { findGuideProblems, getGuide, guideTrack, listGuides, listGuidesOrEmpty } from "./guides";
import { mdxOptions, trackMdxOptions } from "./mdx";

// Each content task adds its slugs here.
const EXPECTED_GUIDES = ["requests", "responses", "errors", "networks", "authentication", "sessions", "roles", "access-control", "form-validation", "lists", "saas-versioning", "sandbox", "monetization", "fees", "mono-codebase"];

const temps: string[] = [];
afterEach(async () => {
  await Promise.all(temps.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

async function tempRoot(guides: { slug: string; order?: number; group?: string; related?: string[]; body?: string }[]) {
  const root = await mkdtemp(path.join(os.tmpdir(), "guides-"));
  temps.push(root);
  for (const g of guides) {
    const dir = path.join(root, "guides", g.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "en.mdx"),
      `---\nslug: "${g.slug}"\ntitle:\n  en: "T"\nsummary: "s"\ngroup: ${g.group ?? "basics"}\norder: ${g.order ?? 1}\nrelated: ${JSON.stringify(g.related ?? [])}\n---\n\n${g.body ?? ""}\n`,
    );
  }
  return root;
}

const problems = async (root: string, slug: string) => findGuideProblems((await getGuide(slug, root))!, root);

describe("guideTrack", () => {
  it("keeps a track guides carry and falls back to Node otherwise", () => {
    expect(guideTrack("go")).toBe("go");
    expect(guideTrack("python")).toBe("python");
    expect(guideTrack(null)).toBe("node");
    expect(guideTrack("unavailable")).toBe("node");
    expect(guideTrack("rust" as Track)).toBe("node");
  });
});

describe("getGuide", () => {
  it("returns null for a bad or unknown slug", async () => {
    for (const slug of ["../etc", "Requests", "nope"]) expect(await getGuide(slug)).toBeNull();
  });
});

describe("listGuides", () => {
  it("sorts by group, then order within the group", async () => {
    const root = await tempRoot([
      { slug: "c", group: "users", order: 1 },
      { slug: "b", order: 2 },
      { slug: "a", order: 1 },
    ]);
    expect((await listGuides(root)).map((g) => g.slug)).toEqual(["a", "b", "c"]);
  });

  it("throws on two guides with the same group and order", async () => {
    const root = await tempRoot([{ slug: "a" }, { slug: "b" }]);
    await expect(listGuides(root)).rejects.toThrow(/same order 1/);
  });

  it("listGuidesOrEmpty logs a broken guide and returns none", async () => {
    const root = await tempRoot([{ slug: "a", group: "misc" }]);
    const log = console.error;
    console.error = () => {};
    try {
      expect(await listGuidesOrEmpty(root)).toEqual([]);
    } finally {
      console.error = log;
    }
  });
});

describe("findGuideProblems", () => {
  it("names a related lesson that does not exist", async () => {
    const root = await tempRoot([{ slug: "a", related: ["track/99-missing"] }]);
    const found = await problems(root, "a");
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('related lesson "track/99-missing" does not exist');
  });

  it("reports a code step that skips a language", async () => {
    const root = await tempRoot([{ slug: "a", body: "<Code node>\n\nx\n\n</Code>\n<Code go>\n\ny\n\n</Code>" }]);
    expect(await problems(root, "a")).toHaveLength(1);
  });
});

/** Compiles every guide as its page does (Node adds the JavaScript twins; Python and Go share the plain options). */
async function compileGuides(root?: string) {
  const { serialize } = await import("next-mdx-remote/serialize");
  const node = await trackMdxOptions("node");
  for (const { slug } of await listGuides(root)) {
    const { source } = (await getGuide(slug, root))!;
    for (const options of [node, mdxOptions]) await expect(serialize(source, options), slug).resolves.toBeTruthy();
  }
}

describe("compileGuides", () => {
  it("fails on a guide with broken MDX", async () => {
    const root = await tempRoot([{ slug: "a", body: "<Code node>\n\nx" }]);
    await expect(compileGuides(root)).rejects.toThrow();
  });
});

describe("repo guides", () => {
  it("every guide compiles as MDX", () => compileGuides(), 30_000);

  it("has every expected guide", async () => {
    const slugs = (await listGuides()).map((g) => g.slug);
    for (const slug of EXPECTED_GUIDES) expect(slugs).toContain(slug);
  });

  it("has exactly the 15 guides, in group order", async () => {
    expect((await listGuides()).map((g) => g.slug)).toEqual(EXPECTED_GUIDES);
  });

  it("has no problems in any guide", async () => {
    for (const { slug } of await listGuides()) {
      expect({ slug, problems: await findGuideProblems((await getGuide(slug))!) }).toEqual({ slug, problems: [] });
    }
  });
});

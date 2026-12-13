import { describe, expect, it } from "vitest";
import { getLesson, listLessons } from "./content";
import { buildSearchIndex, toWords } from "./searchIndex";

async function repoLessons() {
  const metas = await listLessons();
  const lessons = await Promise.all(metas.map((m) => getLesson(m.slug, "en")));
  return lessons.filter((l) => l !== null);
}

describe("toWords", () => {
  it("drops JSX tags and markdown punctuation, keeps words inside code, sorted and unique", () => {
    expect(toWords("<RealCode>Set a **Cookie** `res.cookie()`</RealCode>")).toEqual(["cookie", "res", "set"]);
  });
  it("keeps the text between tags with attributes, and drops code-fence backticks", () => {
    expect(toWords('<Code node lang="js">\n```js\nconst x = 1;\n```\n</Code>')).toEqual(["const", "js"]);
  });
  it("keeps words inside fenced code that look like tags", () => {
    const body = [
      "<RealCode>",
      "```ts",
      "function load(): Promise<User> {",
      "  for (let i = 0; i < n; i++) {",
      "    items.map((x) => x);",
      "```",
      "</RealCode>",
    ].join("\n");
    const words = toWords(body);
    for (const w of ["promise", "user", "load", "items", "map"]) expect(words).toContain(w);
    expect(words).not.toContain("realcode");
    const doc = buildSearchIndex([
      { meta: { slug: "x", order: 1, title: { en: "X" }, summary: "s", estimatedMinutes: 1 }, source: `## Code\n${body}` },
    ])[0];
    for (const w of ["promise", "user", "load"]) expect(doc.sections[0].words).toContain(w);
  });
  it("gives nothing for punctuation-only input", () => {
    expect(toWords("(.*?!   ")).toEqual([]);
  });
});

describe("buildSearchIndex", () => {
  it("splits each lesson into sections of word lists, without readable sentences", async () => {
    const docs = buildSearchIndex(await repoLessons());
    for (const doc of docs) {
      for (const s of doc.sections) {
        for (const w of s.words) expect(w).not.toMatch(/\s/);
        expect(s.words).toEqual([...new Set(s.words)].sort());
      }
    }
    const auth = docs.find((d) => d.slug === "08-authentication-and-sessions");
    expect(auth?.sections.some((s) => s.heading === "Making cookies safer" && s.words.includes("cookie"))).toBe(true);
  });
  it("puts the text before the first ## heading in a section with an empty heading", () => {
    const docs = buildSearchIndex([
      {
        meta: { slug: "x", order: 1, title: { en: "X" }, summary: "s", estimatedMinutes: 1 },
        source: "Intro words\n\n## First part\nBody here\n```sh\n## not a heading\n```\n",
      },
    ]);
    expect(docs[0].sections).toEqual([
      { heading: "", words: ["intro", "words"] },
      { heading: "First part", words: ["body", "first", "heading", "here", "not", "part", "sh"] },
    ]);
  });
});

describe("toWords and Try it blocks", () => {
  it("drops the words inside a tryit fence so answers are not indexed", () => {
    const words = toWords("intro\n```tryit\nkind: sql\nanswer: SELECT secretword\n```\nafter");
    expect(words).not.toContain("secretword");
    expect(words).toContain("intro");
    expect(words).toContain("after");
  });
  it("drops a tryit fence in CRLF source too", () => {
    const words = toWords("intro\r\n```tryit\r\nkind: sql\r\nanswer: SELECT secretword\r\n```\r\nafter");
    expect(words).not.toContain("secretword");
    expect(words).toContain("after");
  });
});

import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { headingsFromSource, slugify, textOf } from "./lessonHeadings";

describe("slugify", () => {
  it("lowercases, drops punctuation and joins words with dashes", () => {
    expect(slugify("3. Run it with `npm start`!")).toBe("3-run-it-with-npm-start");
    expect(slugify("  Check it works  ")).toBe("check-it-works");
  });
});

describe("textOf", () => {
  it("reads the text out of nested React children", () => {
    expect(textOf(["Run ", createElement("code", null, "npm start"), " now"])).toBe("Run npm start now");
  });
});

describe("headingsFromSource", () => {
  const src = [
    "**Goal:** something",
    "## Steps",
    "### 1. Install `redis`",
    "```bash",
    "## not a heading",
    "```",
    "### 2. Use it",
    "## Check it works",
    "## Check it works",
  ].join("\n");

  it("lists h2 and h3 headings outside code fences, with ids that match slugify", () => {
    expect(headingsFromSource(src)).toEqual([
      { depth: 2, text: "Steps", id: "steps" },
      { depth: 3, text: "1. Install redis", id: "1-install-redis" },
      { depth: 3, text: "2. Use it", id: "2-use-it" },
      { depth: 2, text: "Check it works", id: "check-it-works" },
      { depth: 2, text: "Check it works", id: "check-it-works-2" },
    ]);
  });

  it("matches the id a rendered heading gets from its children", () => {
    const [, install] = headingsFromSource(src);
    expect(slugify(textOf(["1. Install ", createElement("code", null, "redis")]))).toBe(install.id);
  });
});

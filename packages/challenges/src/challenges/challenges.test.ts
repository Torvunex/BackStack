import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { challengeSchema } from "../schema.ts";
import { challenges, getChallenge } from "./index.ts";

const tracks = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "content", "tracks");

describe("challenges 01 to 04", () => {
  it("lists them in order with the expected help levels", () => {
    expect(challenges.map((c) => [c.slug, c.help])).toEqual([
      ["01-health-check", "starter"],
      ["02-echo-json", "starter"],
      ["03-validate-input", "hints"],
      ["04-todo-crud", "hints"],
    ]);
  });

  it("getChallenge finds one by slug", () => {
    expect(getChallenge("04-todo-crud")?.title).toBe("Todo CRUD");
    expect(getChallenge("nope")).toBeUndefined();
  });

  for (const c of challenges) {
    describe(c.slug, () => {
      it("parses with challengeSchema", () => {
        expect(challengeSchema.safeParse(c).success).toBe(true);
      });
      it("starts at version 1", () => {
        expect(c.version).toBe(1);
      });
      it("points at a lesson that exists, with its real title", () => {
        const file = path.join(tracks, c.lesson.slug, "en.mdx");
        expect(fs.existsSync(file)).toBe(true);
        const text = fs.readFileSync(file, "utf8");
        expect(text).toContain(`slug: "${c.lesson.slug}"`);
        expect(text).toContain(`en: "${c.lesson.title}"`);
      });
      it("needs no database", () => {
        expect(c.needsDatabase).toBe(false);
      });
    });
  }
});

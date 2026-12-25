import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { challengeSchema } from "../schema.ts";
import { challenges, getChallenge } from "./index.ts";

const tracks = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..", "content", "tracks");

describe("challenges 01 to 07", () => {
  it("lists them in order with the expected help levels", () => {
    expect(challenges.map((c) => [c.slug, c.help])).toEqual([
      ["01-health-check", "starter"],
      ["02-echo-json", "starter"],
      ["03-validate-input", "hints"],
      ["04-todo-crud", "hints"],
      ["05-persist-notes", "hints"],
      ["06-protected-notes", "own"],
      ["07-admin-and-paging", "own"],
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
      if (c.help === "starter") {
        it("has a Go starter that reads the port from PORT", () => {
          expect(c.starter?.go).toBeTruthy();
          expect(c.starter?.go).toContain('os.Getenv("PORT")');
        });
      }
      it("needs a database exactly for 05 to 07", () => {
        expect(c.needsDatabase).toBe(Number(c.slug.slice(0, 2)) >= 5);
      });
    });
  }
});

describe("database challenges 05 to 07", () => {
  for (const slug of ["05-persist-notes", "06-protected-notes", "07-admin-and-paging"]) {
    it(`${slug} proves the server writes to the Lab database before anything else counts`, () => {
      const steps = getChallenge(slug)!.steps;
      const guard = steps.findIndex((s) => s.kind === "sql");
      expect(guard).toBeGreaterThan(0);
      const step = steps[guard]!;
      expect(step.kind === "sql" && step.expectRows).toBe(1);
      expect(step.kind === "sql" && step.failMessage).toContain("different database than LAB_DATABASE_URL");
    });
  }
});

describe("hints", () => {
  it("a hint that names Node or Python covers Go too", () => {
    for (const c of challenges) {
      for (const hint of c.hints ?? []) {
        if (/\b(Node|Python|Express|FastAPI)\b/.test(hint)) expect(hint, c.slug).toMatch(/\bGo\b/);
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import type { Session } from "./access";
import { listLessons } from "./content";
import { CURIOUS, SNIPPETS, heroAction } from "./landing";

const lessons: LessonMeta[] = Array.from({ length: 11 }, (_, i) => ({
  slug: `l${i}`,
  order: i,
  title: { en: `Lesson ${i}` },
  summary: "",
  estimatedMinutes: 5,
}));
const slugs = lessons.map((l) => l.slug);

const user = { id: "u", email: "rafi@example.com", displayName: "Rafi", timezone: "UTC", language: "en", theme: "dark", onboarded: true };
const signedIn: Session = { status: "signedIn", user };

describe("heroAction", () => {
  it("signed out → sign up", () => {
    expect(heroAction({ status: "signedOut" }, null, lessons)).toEqual({ key: "home.getStarted", href: "/register?next=%2Flearn" });
  });
  it("signed in → Continue to the next lesson", () => {
    expect(heroAction(signedIn, { completed: ["l0"], skipped: [], streak: 1 }, lessons)).toEqual({
      key: "sidebar.continue",
      params: { title: "Lesson 1" },
      href: "/learn/l1",
    });
  });
  it("signed in, all done → Review the course", () => {
    expect(heroAction(signedIn, { completed: slugs, skipped: [], streak: 1 }, lessons)).toEqual({ key: "home.review", href: "/learn" });
  });
  it("unknown session or missing progress → Start learning", () => {
    expect(heroAction({ status: "unknown" }, null, lessons)).toEqual({ key: "home.start", href: "/learn" });
    expect(heroAction(signedIn, null, lessons)).toEqual({ key: "home.start", href: "/learn" });
  });
});

describe("landing content", () => {
  it("every Curious link points at a lesson that exists", async () => {
    const real = new Set((await listLessons()).map((l) => l.slug)); // reads content/foundation
    for (const c of CURIOUS) expect(real.has(c.slug)).toBe(true);
    expect(CURIOUS).toHaveLength(8);
  });
  it("has the four snippets, with no secrets in them", () => {
    expect(SNIPPETS.map((s) => s.tab)).toEqual(["Login", "Password", "Database", "Endpoint"]);
    for (const s of SNIPPETS) expect(s.code).not.toMatch(/postgres:\/\/\w+:\w+@|sk_live|password\s*=\s*["'][^"']+["']/i);
  });
  it("keeps each snippet short: 8 to 12 lines", () => {
    for (const s of SNIPPETS) {
      const lines = s.code.split("\n").length;
      expect(lines).toBeGreaterThanOrEqual(8);
      expect(lines).toBeLessThanOrEqual(12);
    }
  });
});

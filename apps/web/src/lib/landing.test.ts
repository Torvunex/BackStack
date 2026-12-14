import { describe, expect, it } from "vitest";
import type { LessonMeta } from "@backstack/shared";
import type { Session } from "./access";
import { heroAction } from "./landing";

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

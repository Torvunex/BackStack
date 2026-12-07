import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { LessonMeta } from "@backstack/shared";

vi.mock("next/navigation", () => ({
  usePathname: () => "/learn",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { Sidebar } from "./Sidebar";
import type { Session } from "@/lib/access";
import type { Progress } from "@/lib/session";

const lessons: LessonMeta[] = Array.from({ length: 11 }, (_, i) => ({
  slug: `l${i}`,
  order: i,
  title: { en: `Lesson ${i}` },
  summary: "",
  estimatedMinutes: 5,
}));
const slugs = lessons.map((l) => l.slug);

const user = { id: "u", email: "rafi@example.com", displayName: "Rafi", timezone: "UTC", xp: 20, language: "en", theme: "dark", onboarded: true };
const signedIn: Session = { status: "signedIn", user };

function render(session: Session, progress: Progress | null, collapsed = false, list = lessons) {
  return renderToStaticMarkup(
    <Sidebar lang="en" theme="system" session={session} progress={progress} lessons={list} collapsed={collapsed} />,
  );
}

describe("Sidebar", () => {
  it("signed out offers a free account and shows no course progress", () => {
    const html = render({ status: "signedOut" }, null);
    expect(html).toContain("Sign up free");
    // Keeps the page the visitor is on (usePathname is mocked to /learn) as next.
    expect(html).toContain('href="/register?next=%2Flearn"');
    expect(html).toContain('href="/login?next=%2Flearn"');
    expect(html).not.toContain("Foundations");
  });

  it("signed in shows progress, XP, streak and the next lesson", () => {
    const html = render(signedIn, { completed: slugs.slice(0, 3), skipped: [], streak: 4 });
    expect(html).toContain("Foundations · 3 of 11");
    expect(html).toContain("20 XP");
    expect(html).toContain("4-day streak");
    expect(html).toContain("Continue: Lesson 3");
    expect(html).toContain('href="/learn/l3"');
    expect(html).not.toContain("Sign up free");
    expect(html).toContain("rafi@example.com");
  });

  it("hides Continue once every lesson is done or skipped", () => {
    const html = render(signedIn, { completed: slugs.slice(1), skipped: ["l0"], streak: 1 });
    expect(html).toContain("Foundations · 10 of 11");
    expect(html).not.toContain("Continue:");
  });

  it("shows neither block while the session is unknown", () => {
    const html = render({ status: "unknown" }, null);
    expect(html).not.toContain("Sign up free");
    expect(html).not.toContain("Foundations");
    expect(html).not.toContain("Continue:");
  });

  it("renders the collapsed state from the server", () => {
    expect(render({ status: "signedOut" }, null, true)).toContain('data-collapsed="true"');
    expect(render({ status: "signedOut" }, null, false)).toContain('data-collapsed="false"');
  });

  it("marks the current section and leaves Lab without a link", () => {
    const html = render({ status: "signedOut" }, null);
    expect(html).toMatch(/<a[^>]*href="\/learn"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/learn"/);
    const lab = html.match(/<a[^>]*aria-disabled="true"[^>]*>/)?.[0];
    expect(lab).toBeDefined();
    expect(lab).not.toContain("href=");
    expect(html).toContain("Soon");
  });

  it("uses the theme labels Light / Dark / Auto", () => {
    const html = render({ status: "signedOut" }, null);
    for (const label of [">Light<", ">Dark<", ">Auto<"]) expect(html).toContain(label);
  });

  it("offers EN / বাং to visitors who are not signed in", () => {
    for (const session of [{ status: "signedOut" }, { status: "unknown" }] as Session[]) {
      const html = render(session, null);
      expect(html).toContain(">বাং<");
      expect(html).toContain(">EN<");
    }
  });

  it("keeps language in the (closed) account menu for signed-in users", () => {
    expect(render(signedIn, { completed: [], skipped: [], streak: 0 })).not.toContain("বাং");
  });

  it("hides the course line when no lessons could be read", () => {
    const html = render(signedIn, { completed: [], skipped: [], streak: 2 }, false, []);
    expect(html).not.toContain("Foundations");
    expect(html).not.toContain("Continue:");
    expect(html).toContain("20 XP");
  });

  it("uses no emoji", () => {
    const html = render(signedIn, { completed: [], skipped: [], streak: 0 });
    expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

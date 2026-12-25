import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { LessonMeta, Track, TrackLessonMeta } from "@backstack/shared";

vi.mock("next/navigation", () => ({
  usePathname: () => "/learn",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { Sidebar } from "./Sidebar";
import { MenuProgress, menuLinks } from "./AccountMenu";
import { isActive } from "./SidebarControls";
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
const trackLessons: TrackLessonMeta[] = [1, 2, 3].map((n) => ({
  slug: `t${n}`,
  order: n,
  title: { en: `Track ${n}` },
  summary: "",
  estimatedMinutes: 30,
  section: 1,
  quiz: [],
}));

const user = { id: "u", email: "rafi@example.com", displayName: "Rafi", timezone: "UTC", language: "en", theme: "dark", onboarded: true };
const signedIn: Session = { status: "signedIn", user };

function render(session: Session, progress: Progress | null, list = lessons, community: string | null = null, track: Track | null = null) {
  return renderToStaticMarkup(
    <Sidebar lang="en" session={session} progress={progress} lessons={list} track={track} trackLessons={trackLessons} community={community} />,
  );
}

describe("Sidebar", () => {
  it("signed out offers sign-up and sign-in that come back to the current page", () => {
    const html = render({ status: "signedOut" }, null);
    expect(html).toContain("Sign up free");
    // Keeps the page the visitor is on (usePathname is mocked to /learn) as next.
    expect(html).toContain('href="/register?next=%2Flearn"');
    expect(html).toContain('href="/login?next=%2Flearn"');
    expect(html).not.toContain("Foundations ·");
  });

  it("signed in shows the account menu but no course progress in the body", () => {
    const html = render(signedIn, { completed: slugs.slice(0, 3), skipped: [], streak: 4 });
    expect(html).not.toContain("Foundations ·");
    expect(html).not.toContain("XP");
    expect(html).not.toContain("Sign up free");
    expect(html).toContain("rafi@example.com");
  });

  it("while the session is unknown, still offers sign-up and sign-in and says the account can't be reached", () => {
    const html = render({ status: "unknown" }, null);
    expect(html).toContain("Sign up free");
    expect(html).toContain('href="/login?next=%2Flearn"');
    expect(html).toContain("Can&#x27;t reach your account right now. Reload in a moment.");
    expect(html).not.toContain("rafi@example.com");
  });

  it("signed out shows no unreachable note", () => {
    expect(render({ status: "signedOut" }, null)).not.toContain("reach your account");
  });

  it("shows only the headline links, with Guides marked Soon and unlinked and Lab linked", () => {
    const html = render({ status: "signedOut" }, null);
    for (const label of [">Home<", ">Foundations<", ">Your track<", ">How it works<", ">Guides<", ">Lab<"]) expect(html).toContain(label);
    for (const gone of ["Basic topics", ">Introduction<"]) expect(html).not.toContain(gone);
    expect(html).toContain('href="/learn"');
    expect(html).toContain('href="/#intro"');
    expect(html).toContain('href="/lab"');
    expect(html.match(/aria-disabled="true"/g)?.length).toBe(1);
    expect(html.match(/>Soon</g)?.length).toBe(1);
    expect(html).not.toContain("Lesson 3"); // no lesson list
  });

  it("links to the track section of /learn", () => {
    const html = render({ status: "signedOut" }, null);
    expect(html).toMatch(/<a[^>]*href="\/learn#track"[^>]*>[\s\S]*?Your track/);
  });

  it("marks the current section and leaves the Soon placeholders without a link", () => {
    const html = render({ status: "signedOut" }, null);
    expect(html).toMatch(/<a[^>]*href="\/learn"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/learn"/);
    for (const soon of html.match(/<a[^>]*aria-disabled="true"[^>]*>/g) ?? []) expect(soon).not.toContain("href=");
  });

  it("has no language switch (the site is English only)", () => {
    for (const session of [{ status: "signedOut" }, { status: "unknown" }, signedIn] as Session[]) {
      const html = render(session, { completed: [], skipped: [], streak: 0 });
      expect(html).not.toContain(">EN<");
      expect(html).not.toMatch(/[ঀ-৿]/);
    }
  });

  it("uses no emoji", () => {
    const html = render(signedIn, { completed: [], skipped: [], streak: 0 });
    expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});

describe("AccountMenu progress", () => {
  it("MenuProgress shows the course line, bar and streak", () => {
    const html = renderToStaticMarkup(<MenuProgress lang="en" progress={{ completed: slugs.slice(0, 3), skipped: [], streak: 4 }} lessons={lessons} trackLine={null} />);
    expect(html).toContain("Foundations · 2 of 10");
    expect(html).toContain("4-day streak");
    expect(html).not.toContain("XP");
  });

  it("MenuProgress adds the track line and bar when a track is chosen", () => {
    const html = renderToStaticMarkup(
      <MenuProgress lang="en" progress={{ completed: [...slugs.slice(0, 3), "track-t1"], skipped: [], streak: 1 }} lessons={lessons.slice(0, 3)} trackLine={{ track: "python", done: 1, total: 3 }} />,
    );
    expect(html).toContain("Foundations · 2 of 2");
    expect(html).toContain("Python track · 1 of 3");
  });

  it("MenuProgress has no track line without a track, and Foundations ignores track slugs", () => {
    const html = renderToStaticMarkup(
      <MenuProgress lang="en" progress={{ completed: ["l0", "track-t1"], skipped: [], streak: 1 }} lessons={lessons} trackLine={null} />,
    );
    expect(html).not.toContain("track ·");
    expect(html).toContain("Foundations · 0 of 10");
  });

  it("MenuProgress leaves the welcome out of the Foundations count, like the lesson pages", () => {
    const html = renderToStaticMarkup(<MenuProgress lang="en" progress={{ completed: ["l0"], skipped: [], streak: 1 }} lessons={lessons.slice(0, 1)} trackLine={null} />);
    expect(html).not.toContain("Foundations ·");
  });

  it("MenuProgress renders nothing without progress", () => {
    expect(renderToStaticMarkup(<MenuProgress lang="en" progress={null} lessons={lessons} trackLine={null} />)).toBe("");
  });

  it("MenuProgress shows only the streak when there are no lessons", () => {
    const html = renderToStaticMarkup(<MenuProgress lang="en" progress={{ completed: [], skipped: [], streak: 2 }} lessons={[]} trackLine={null} />);
    expect(html).toContain("2-day streak");
    expect(html).not.toContain("Foundations ·");
  });

  it("menuLinks lists Continue first, then Profile, Change password, Redo the interview", () => {
    expect(menuLinks({ href: "/learn/l3", title: "Lesson 3" }).map((l) => l.href)).toEqual(["/learn/l3", "/profile", "/profile#password", "/welcome?redo=1"]);
  });

  it("menuLinks drops Continue when there is no next lesson", () => {
    expect(menuLinks(null).map((l) => l.href)).toEqual(["/profile", "/profile#password", "/welcome?redo=1"]);
  });
});

describe("account menu data", () => {
  it("never carries track quiz data to the client menu", () => {
    const quizLessons = trackLessons.map((l) => ({ ...l, quiz: [{ q: "SECRETQ", options: ["a", "b"], answer: 1, why: "SECRETWHY" }] }));
    const html = renderToStaticMarkup(
      <Sidebar lang="en" session={signedIn} progress={{ completed: slugs.concat("track-t1"), skipped: [], streak: 1 }} lessons={lessons} track="node" trackLessons={quizLessons} community={null} />,
    );
    expect(html).not.toMatch(/SECRET|quiz|answer/);
  });
});

describe("Sidebar community link", () => {
  it("is absent when no link is set", () => {
    expect(render({ status: "signedOut" }, null)).not.toMatch(/community|discord/i);
  });
  it("is an external, safe anchor when set", () => {
    const html = render({ status: "signedOut" }, null, lessons, "https://discord.gg/abc");
    expect(html).toContain('href="https://discord.gg/abc"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Join the community");
  });
});

describe("isActive", () => {
  it("makes Your track, not Foundations, the current item on a track lesson", () => {
    expect(isActive("/learn/track/04-your-first-server", "/learn#track")).toBe(true);
    expect(isActive("/learn/track/04-your-first-server", "/learn")).toBe(false);
  });
  it("keeps Foundations current on /learn and its lessons", () => {
    expect(isActive("/learn", "/learn")).toBe(true);
    expect(isActive("/learn/01-what-is-a-server", "/learn")).toBe(true);
    expect(isActive("/learn", "/learn#track")).toBe(false);
    expect(isActive("/learn/01-what-is-a-server", "/learn#track")).toBe(false);
  });
  it("matches home only on /", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/learn", "/")).toBe(false);
  });
});

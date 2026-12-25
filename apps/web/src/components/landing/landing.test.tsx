import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { challenges } from "@backstack/challenges";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import type { Session } from "@/lib/access";
import { taskDemo } from "@/lib/taskDemo";
import { COMMANDS } from "./CommandPill";
import { FinalCta } from "./FinalCta";
import { Hero } from "./Hero";
import { HomeFooter } from "./HomeFooter";
import { HomeNav } from "./HomeNav";
import { ReviewLane } from "./ReviewLane";
import { RollingWindows } from "./RollingWindows";
import { TaskCards } from "./TaskCards";

const user = { id: "u", email: "rafi@example.com", displayName: "Rafi", timezone: "UTC", language: "en", theme: "dark", onboarded: true };
const signedIn: Session = { status: "signedIn", user };
const start = { key: "home.start", href: "/learn" };

describe("HomeNav", () => {
  const nav = (session: Session) => renderToStaticMarkup(<HomeNav lang="en" theme="dark" session={session} />);
  it("links Learn and Lab; Review is marked Soon and is not a link", () => {
    const html = nav({ status: "signedOut" });
    expect(html).toContain('href="/learn"');
    expect(html).toContain('href="/lab"');
    expect(html).toContain("Soon");
    expect(html).not.toMatch(/href="[^"]*review/i);
  });
  it("on narrow screens a menu button opens Learn, Lab and Review; the inline links hide", () => {
    const html = nav({ status: "signedOut" });
    expect(html).toMatch(/<button[^>]*aria-label="Menu"[^>]*>/);
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*>/);
    expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>/);
    // The button only shows below the sm breakpoint, where the inline links are hidden.
    expect(html).toMatch(/<button[^>]*class="[^"]*sm:hidden[^"]*"/);
    // Closed: the drawer isn't rendered yet.
    expect(html).not.toContain('role="dialog"');
  });
  it("signed out: Sign in; signed in: the account initial; unknown: neither", () => {
    expect(nav({ status: "signedOut" })).toContain("Sign in");
    const inHtml = nav(signedIn);
    expect(inHtml).toContain('href="/profile"');
    expect(inHtml).not.toContain("Sign in");
    const unknown = nav({ status: "unknown" });
    expect(unknown).not.toContain("Sign in");
    expect(unknown).not.toContain('href="/profile"');
  });
});

describe("Hero and the command box", () => {
  it("shows the real published command and the visitor's next step", () => {
    const html = renderToStaticMarkup(<Hero action={{ key: "sidebar.continue", href: "/learn/04-x" }} actionLabel="Continue: Status codes" />);
    expect(html).toContain(COMMANDS.npm);
    expect(html).toContain('href="/learn/04-x"');
    expect(html).toContain("Continue: Status codes");
    expect(html).toContain('href="/lab"');
  });
  it("every package manager runs the same backstack-lab list", () => {
    for (const cmd of Object.values(COMMANDS)) expect(cmd).toMatch(/backstack-lab list$/);
  });
  it("the final call to action repeats the command and the button", () => {
    const html = renderToStaticMarkup(<FinalCta action={start} actionLabel="Start learning" />);
    expect(html).toContain(COMMANDS.npm);
    expect(html).toContain("Start learning");
  });
});

describe("RollingWindows", () => {
  it("gives screen readers the real numbers, and labels the progress bar as an example", () => {
    const html = renderToStaticMarkup(<RollingWindows stats={{ languages: 3, foundationLessons: 11, trackLessons: 17, challenges: 7, tryIt: 10 }} />);
    for (const n of [3, 11, 17, 7, 10]) expect(html).toContain(`<span class="sr-only">${n}</span>`);
    expect(html).toContain("Progress (example)");
  });
  it("names one language chip per pickable track: Node.js, Python and Go", () => {
    const html = renderToStaticMarkup(<RollingWindows stats={{ languages: 3, foundationLessons: 11, trackLessons: 17, challenges: 7, tryIt: 10 }} />);
    const chips = [...html.matchAll(/<span class="rounded-full border border-border px-2 py-0\.5 text-xs text-muted">([^<]*)<\/span>/g)].map((m) => m[1]);
    expect(chips).toEqual(["Node.js", "Python", "Go"]);
  });
});

describe("TaskCards", () => {
  it("one card per real challenge, each linking to it and describing its check", () => {
    const tasks = challenges.map((c) => ({ slug: c.slug, title: c.title, lessonTitle: c.lesson.title, demo: taskDemo(c) }));
    const html = renderToStaticMarkup(<TaskCards tasks={tasks} />);
    for (const c of challenges) expect(html).toContain(`href="/lab/${c.slug}"`);
    expect(html.match(/Example check:/g)).toHaveLength(challenges.length);
  });
});

describe("ReviewLane", () => {
  it("says plainly that review is not built and the code is an example", () => {
    const html = renderToStaticMarkup(<ReviewLane />);
    expect(html).toContain("Coming soon");
    expect(html).toContain("Not built yet.");
    expect(html).toContain("an example, not real submissions");
  });
});

describe("HomeFooter", () => {
  const footer = (community: string | null) => renderToStaticMarkup(<HomeFooter community={community} />);
  it("without a link: the credit stays, no community or Discord text, never GitHub", () => {
    const html = footer(null);
    expect(html).toContain("Built by Rafi, a CS student at CUET.");
    expect(html).not.toMatch(/community|discord/i);
    expect(html).not.toMatch(/github/i);
  });
  it("with a link: an external, safe anchor", () => {
    const html = footer("https://discord.gg/abc");
    expect(html).toContain('href="https://discord.gg/abc"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain(">Join the community</a>");
    expect(html).not.toMatch(/github/i);
  });
});

import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { LessonMeta } from "@backstack/shared";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { LandingView } from "./LandingView";
import { TypingCode } from "./TypingCode";
import { Reveal } from "./Reveal";
import type { Session } from "@/lib/access";

// The real slugs, titles and minutes (sum 79) of content/foundation.
const REAL: [string, string, number][] = [
  ["00-welcome", "Welcome to BackStack", 3],
  ["01-how-the-internet-works", "How the internet works", 6],
  ["02-client-and-server", "Clients and servers", 6],
  ["03-http-requests-and-responses", "HTTP requests and responses", 8],
  ["04-status-codes-and-headers", "Status codes and headers", 8],
  ["05-rest-apis", "REST APIs", 8],
  ["06-json", "JSON", 6],
  ["07-databases-and-sql-basics", "Databases and SQL basics", 9],
  ["08-authentication-and-sessions", "Authentication and sessions", 9],
  ["09-caching-basics", "Caching basics", 7],
  ["10-deploying-a-backend", "Deploying a backend", 9],
];
const realishLessons: LessonMeta[] = REAL.map(([slug, title, estimatedMinutes], order) => ({
  slug,
  order,
  title: { en: title },
  summary: `About ${title}`,
  estimatedMinutes,
}));

const user = { id: "u", email: "rafi@example.com", displayName: "Rafi", timezone: "UTC", language: "en", theme: "dark", onboarded: true };
const signedIn: Session = { status: "signedIn", user };

describe("LandingView", () => {
  it("signed out: trust line from content, sign-up button, Curious links via lessonLink, all lessons, no XP", () => {
    const html = renderToStaticMarkup(<LandingView lang="en" session={{ status: "signedOut" }} progress={null} lessons={realishLessons} community={null} />);
    expect(html).toContain("Free · 10 short lessons · about 80 minutes of reading");
    expect(html).toContain("Learn how the backend really works.");
    expect(html).toContain("Get started, it&#x27;s free");
    expect(html).toContain('href="/login?next=%2Flearn%2F06-json"'); // a locked Curious link
    expect(html).toContain('id="intro"');
    expect(html).toContain('id="lab"');
    expect(html.match(/Start<svg/g)?.length).toBe(11);
    expect(html).not.toContain("See more");
    expect(html).not.toMatch(/\bXP\b/);
  });
  it("signed in: Continue button and welcome-back note", () => {
    const html = renderToStaticMarkup(
      <LandingView lang="en" session={signedIn} progress={{ completed: ["00-welcome"], skipped: [], streak: 1 }} lessons={realishLessons} community={null} />,
    );
    expect(html).toContain("Continue: How the internet works");
    expect(html).toContain("Welcome back, Rafi. You&#x27;ve finished 1 of 11 Foundations pages.");
  });
  it("signed out: the note under the buttons, the free first lesson and the open Lab", () => {
    const html = renderToStaticMarkup(<LandingView lang="en" session={{ status: "signedOut" }} progress={null} lessons={realishLessons} community={null} />);
    expect(html).toContain("No card, no ads. Your progress is saved to your free account.");
    expect(html).toContain('href="/learn/00-welcome"');
    expect(html).toContain("Open to everyone");
    expect(html).toContain("The Lab is open.");
    expect(html).not.toContain("It opens here when it's ready");
    expect(html).not.toContain("We're building a place");
    expect(html).toContain("Foundations");
    expect(html).toContain("Pick Node.js or Python and switch any time.");
    expect(html).not.toContain(">Introduction<");
    for (const gone of ["goes here", "Lab walkthrough", "· Node.js or Python", "then build a real API yourself"]) {
      expect(html).not.toContain(gone);
    }
    expect(html).toContain('id="lessons"');
    expect(html).toContain("A short welcome, then 10 lessons. All free with an account, and the welcome is open to everyone.");
    expect(html).not.toContain("<iframe");
  });
  it("signed in without progress: the short welcome; unknown session: Start learning and no note", () => {
    const short = renderToStaticMarkup(<LandingView lang="en" session={signedIn} progress={null} lessons={realishLessons} community={null} />);
    expect(short).toContain("Welcome back, Rafi.");
    expect(short).not.toContain("Foundations pages.");
    const unknown = renderToStaticMarkup(<LandingView lang="en" session={{ status: "unknown" }} progress={null} lessons={realishLessons} community={null} />);
    expect(unknown).toContain("Start learning");
    expect(unknown).not.toContain("Welcome back");
    expect(unknown).not.toContain("No card, no ads");
  });
  it("marks the next lesson from progress, as /learn does", () => {
    const html = renderToStaticMarkup(
      <LandingView lang="en" session={signedIn} progress={{ completed: ["00-welcome"], skipped: [], streak: 1 }} lessons={realishLessons} community={null} />,
    );
    expect(html).toContain("Next up");
    expect(html).toContain("Done");
    expect(html).toContain('href="/learn/06-json"'); // signed in: no sign-in detour
  });
});

describe("TypingCode", () => {
  it("is hidden from screen readers, with one sentence describing it, and shows the first snippet's tabs", () => {
    const html = renderToStaticMarkup(<TypingCode lang="en" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="sr-only"');
    expect(html).toContain("A code window typing short examples");
    expect(html).toContain("auth/login.ts");
    for (const tab of ["Login", "Password", "Database", "Endpoint"]) expect(html).toContain(`>${tab}</b>`);
  });
  it("wraps long lines instead of scrolling sideways", () => {
    const html = renderToStaticMarkup(<TypingCode lang="en" />);
    const pre = html.slice(html.indexOf("<pre"), html.indexOf(">", html.indexOf("<pre")));
    expect(pre).toContain("whitespace-pre-wrap");
    expect(pre).not.toContain("overflow-x-auto");
    expect(pre).not.toContain("whitespace-pre ");
  });
  it("is tall enough on phones for the tallest wrapped snippet, so typing never pushes the page", () => {
    const html = renderToStaticMarkup(<TypingCode lang="en" />);
    const pre = html.slice(html.indexOf("<pre"), html.indexOf(">", html.indexOf("<pre")));
    // Measured from SNIPPETS at 12px / 1.65 with a 0.6em-wide monospace font (19.8px a row
    // plus 40px padding): 20 rows at 320px wide, 17 from 400px, 13 from 480px.
    expect(pre).toContain("min-h-[440px]");
    expect(pre).toContain("min-[400px]:min-h-[380px]");
    expect(pre).toContain("min-[480px]:min-h-[300px]");
  });
});

describe("Reveal", () => {
  it("never hides content in the server HTML", () => {
    const html = renderToStaticMarkup(
      <Reveal>
        <p>Hello</p>
      </Reveal>,
    );
    expect(html).toContain("Hello");
    expect(html).not.toContain('data-reveal="hidden"');
  });
});

describe("Built by Rafi and the community link", () => {
  const out = (community: string | null) =>
    renderToStaticMarkup(<LandingView lang="en" session={{ status: "signedOut" }} progress={null} lessons={realishLessons} community={community} />);
  it("without a link: the credit stays, no community or Discord text, never GitHub", () => {
    const html = out(null);
    expect(html).toContain("Built by Rafi, a CS student at CUET.");
    expect(html).not.toMatch(/community|discord/i);
    expect(html).not.toMatch(/github/i);
  });
  it("with a link: an external, safe anchor", () => {
    const html = out("https://discord.gg/abc");
    expect(html).toContain('href="https://discord.gg/abc"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Join the community on Discord");
    expect(html).not.toMatch(/github/i);
  });
  it("the footer has the community link only when one is set", () => {
    const footer = (html: string) => html.slice(html.indexOf("<footer"), html.indexOf("</footer>"));
    const on = footer(out("https://discord.gg/abc"));
    expect(on).toContain('href="https://discord.gg/abc"');
    expect(on).toContain('rel="noopener noreferrer"');
    expect(on).toContain(">Join the community</a>");
    expect(footer(out(null))).not.toMatch(/community|discord|<a /i);
  });
});

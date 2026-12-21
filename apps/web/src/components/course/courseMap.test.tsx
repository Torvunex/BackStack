import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));

import { CourseMap } from "./CourseMap";
import { ContinueCard } from "./ContinueCard";
import { FoldedSection } from "./FoldedSection";
import { WakingNote } from "./WakingNote";
import { TrackSections } from "@/components/track/TrackSections";
import enMessages from "@/messages/en.json";

const stages = [
  { id: "foundations", section: 0, done: 3, total: 3 },
  { id: "section-1", section: 1, done: 1, total: 4 },
  { id: "section-7", section: 7, done: 0, total: 11 },
];

describe("CourseMap", () => {
  const html = renderToStaticMarkup(<CourseMap lang="en" stages={stages} currentId="section-1" />);
  it("links every stage to its section on the page", () => {
    expect(html).toContain('href="#foundations"');
    expect(html).toContain('href="#section-1"');
    expect(html).toContain('href="#section-7"');
  });
  it("names the stages and shows done of total", () => {
    expect(html).toContain("Foundations");
    expect(html).toContain("Getting started");
    expect(html).toContain("Intermediate");
    expect(html).toContain("1/4");
  });
  it("marks the current stage for assistive tech", () => {
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
  });
});

describe("FoldedSection", () => {
  it("is an Animate UI collapsible: open, with its id, heading button, count and rows", () => {
    const html = renderToStaticMarkup(
      <FoldedSection id="section-1" title="Getting started" done={1} total={4} open>
        <p>rows</p>
      </FoldedSection>,
    );
    expect(html).toContain('id="section-1"');
    expect(html).toContain('data-slot="collapsible"');
    expect(html).toMatch(/<button[^>]*aria-expanded="true"[^>]*data-slot="collapsible-trigger"|<button[^>]*data-slot="collapsible-trigger"[^>]*aria-expanded="true"/);
    expect(html).toContain("1/4");
    expect(html).toContain("<p>rows</p>");
  });
  it("starts closed otherwise, with its rows not rendered", () => {
    const html = renderToStaticMarkup(
      <FoldedSection id="x" title="X" done={0} total={1} open={false}>
        <p>rows</p>
      </FoldedSection>,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<p>rows</p>");
  });
  it("puts its rows in .fold-body, where globals.css cascades them in", () => {
    const html = renderToStaticMarkup(
      <FoldedSection id="x" title="X" done={0} total={1} open>
        <p />
      </FoldedSection>,
    );
    expect(html).toContain('class="fold-body');
  });
});

describe("ContinueCard", () => {
  it("links to the next lesson with its title", () => {
    const html = renderToStaticMarkup(<ContinueCard lang="en" href="/learn/track/routes" title="Routes" />);
    expect(html).toContain('href="/learn/track/routes"');
    expect(html).toContain("Routes");
    expect(html).toContain(enMessages["learn.continue"]);
  });
});

describe("WakingNote", () => {
  it("says the server is waking instead of reporting an error", () => {
    const html = renderToStaticMarkup(<WakingNote lang="en" />);
    expect(html).toContain(enMessages["learn.waking"]);
    expect(enMessages["learn.waking"]).not.toMatch(/couldn't|error|failed/i);
  });
});

describe("TrackSections folded", () => {
  const q = { q: "Q?", options: ["a", "b"], answer: 0, why: "w" };
  const lesson = (slug: string, order: number, section: 1 | 7) => ({
    slug, order, section, title: { en: slug }, summary: "s", estimatedMinutes: 10, quiz: [q, q],
  });
  it("folds each section and opens only the given one", () => {
    const html = renderToStaticMarkup(
      <TrackSections
        lang="en"
        lessons={[lesson("01-a", 1, 1), lesson("18-b", 2, 7)]}
        progress={{ completed: ["track-01-a"], skipped: [] }}
        openId="section-7"
      />,
    );
    expect(html.match(/data-slot="collapsible"/g)).toHaveLength(2);
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
    // The open one is section 7: its root carries the id and data-state="open".
    expect(html).toMatch(/<div[^>]*(id="section-7"[^>]*data-state="open"|data-state="open"[^>]*id="section-7")/);
  });
});

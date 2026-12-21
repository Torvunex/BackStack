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
  it("renders an open details block with its id and count when open", () => {
    const html = renderToStaticMarkup(
      <FoldedSection id="section-1" title="Getting started" done={1} total={4} open>
        <p>rows</p>
      </FoldedSection>,
    );
    expect(html).toContain('id="section-1"');
    expect(html).toMatch(/<details[^>]* open=""/);
    expect(html).toContain("1/4");
    expect(html).toContain("<p>rows</p>");
  });
  it("is a .fold, so the panel glides open and its rows cascade in (globals.css)", () => {
    const html = renderToStaticMarkup(
      <FoldedSection id="x" title="X" done={0} total={1} open>
        <p />
      </FoldedSection>,
    );
    expect(html).toMatch(/<details[^>]*class="[^"]*\bfold\b/);
    expect(html).toContain('class="fold-body');
  });
  it("starts closed otherwise", () => {
    const html = renderToStaticMarkup(
      <FoldedSection id="x" title="X" done={0} total={1} open={false}>
        <p />
      </FoldedSection>,
    );
    expect(html).not.toMatch(/<details[^>]* open=""/);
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
    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html.match(/<details[^>]* open=""/g)).toHaveLength(1);
    expect(html).toMatch(/<details[^>]*id="section-7"[^>]* open=""|<details[^>]* open=""[^>]*id="section-7"/);
  });
});

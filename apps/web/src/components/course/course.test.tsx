import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { LessonMeta, TrackLessonMeta } from "@backstack/shared";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

import { LessonRow } from "./LessonRow";
import { SkipMode, skipBody } from "./SkipMode";
import { TrackSections } from "../track/TrackSections";
import { asTrackProgress, foundationDone } from "../../lib/trackCourse";

const lesson = (slug: string, order: number): LessonMeta =>
  ({ slug, order, title: { en: `Title ${slug}` }, summary: `About ${slug}`, estimatedMinutes: 5 }) as LessonMeta;

const lessons = [lesson("a", 0), lesson("b", 1), lesson("c", 2), lesson("d", 3)];

describe("LessonRow", () => {
  it("renders the done tag with a check icon and no emoji", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lessons[0]} index={0} state="done" href="/learn/a" free={false} />,
    );
    expect(html).toContain("Done");
    expect(html).toContain("<svg");
    expect(html).not.toMatch(/[✓✔\u{1F300}-\u{1FAFF}]/u);
  });
  it("renders the open-to-everyone tag", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lessons[0]} index={0} state="todo" href="/learn/a" free />,
    );
    expect(html).toContain("Open to everyone");
  });
  it("links to the given href and marks next up", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lessons[1]} index={1} state="next" href="/login?next=x" free={false} />,
    );
    expect(html).toContain('href="/login?next=x"');
    expect(html).toContain("Next up");
  });
  it("is a plain row: two-digit number, title, summary, Start, no card box", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lessons[2]} index={2} state="todo" href="/learn/c" free={false} />,
    );
    expect(html).toContain(">02<");
    expect(html).toContain("Start");
    expect(html).not.toContain("rounded-xl");
  });
  it("says Review for done rows and Start for todo and next rows, never See more", () => {
    const row = (state: "done" | "todo" | "next") =>
      renderToStaticMarkup(<LessonRow lang="en" lesson={lessons[0]} index={0} state={state} href="/learn/a" free={false} />);
    expect(row("done")).toContain("Review");
    expect(row("done")).not.toContain("Start");
    expect(row("todo")).toContain("Start");
    expect(row("next")).toContain("Start");
    for (const s of ["done", "todo", "next"] as const) expect(row(s)).not.toContain("See more");
  });
  it("wraps title, summary and minutes in a single link", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lessons[0]} index={0} state="todo" href="/learn/a" free={false} />,
    );
    expect(html.match(/<a[\s>]/g)).toHaveLength(1);
    const inside = html.slice(html.indexOf("<a"), html.indexOf("</a>"));
    expect(inside).toContain("Title a");
    expect(inside).toContain("About a");
    expect(inside).toContain("5 min");
  });
  it("shows a check instead of the number when done", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lessons[2]} index={2} state="done" href="/learn/c" free={false} />,
    );
    expect(html).not.toContain(">02<");
    expect(html).toContain("<svg");
  });
});

describe("SkipMode", () => {
  it("renders completed rows as disabled, ticked checkboxes", () => {
    const html = renderToStaticMarkup(<SkipMode lang="en" lessons={lessons} completed={["a"]} skipped={[]} scope="foundation" backHref="/learn" />);
    const first = html.split("<input")[1].split(">")[0];
    expect(first).toContain("disabled");
    expect(first).toContain("checked");
    expect(html).toContain("0 selected");
  });
  it("pre-ticks current skips and counts them", () => {
    const html = renderToStaticMarkup(<SkipMode lang="en" lessons={lessons} completed={[]} skipped={["b", "c"]} scope="foundation" backHref="/learn" />);
    expect(html).toContain("2 selected");
    expect(html.match(/checked/g)?.length).toBe(2);
  });
  it("ignores stale skips for lessons that no longer exist or are completed", () => {
    const html = renderToStaticMarkup(
      <SkipMode lang="en" lessons={lessons} completed={["a"]} skipped={["a", "b", "gone"]} scope="foundation" backHref="/learn" />,
    );
    // Only "b" counts; saving must not send the unknown "gone" slug back.
    expect(html).toContain("1 selected");
  });
});

const trackLesson = (slug: string, order: number, section: TrackLessonMeta["section"]): TrackLessonMeta =>
  ({ slug, order, section, title: { en: `Track ${slug}` }, summary: `About ${slug}`, estimatedMinutes: 7, quiz: [] }) as unknown as TrackLessonMeta;

const trackLessons = [trackLesson("t1", 0, 1), trackLesson("t2", 1, 1), trackLesson("t3", 2, 2)];

describe("TrackSections", () => {
  const html = renderToStaticMarkup(
    <TrackSections lang="en" lessons={trackLessons} progress={{ completed: ["track-t1"], skipped: [], streak: 0 }} />,
  );
  it("labels each section in order", () => {
    expect(html).toContain("Section 1 · Getting started");
    expect(html).toContain("Section 2 · Building an API");
    expect(html.indexOf("Section 1")).toBeLessThan(html.indexOf("Section 2"));
  });
  it("marks done and next rows and links to the track lesson pages", () => {
    expect(html).toContain("Review");
    expect(html).toContain("Next up");
    for (const s of ["t1", "t2", "t3"]) expect(html).toContain(`href="/learn/track/${s}"`);
  });
  it("shows only status tags, never the free-preview tag", () => {
    expect(html).not.toContain("Open to everyone");
  });
});

describe("SkipMode for a track", () => {
  it("renders only the lessons it is given", () => {
    const html = renderToStaticMarkup(
      <SkipMode lang="en" lessons={asTrackProgress(trackLessons)} completed={[]} skipped={["track-t2", "a"]} scope="track" backHref="/learn#track" />,
    );
    expect(html).toContain("Track t1");
    expect(html).not.toContain("Title a");
    expect(html).toContain("1 selected");
  });
  it("builds a body for its own scope", () => {
    expect(skipBody("track", new Set(["track-t1"]))).toEqual({ scope: "track", slugs: ["track-t1"] });
    expect(skipBody("foundation", ["a"])).toEqual({ scope: "foundation", slugs: ["a"] });
  });
});

describe("foundationDone", () => {
  it("ignores track lessons", () => {
    const progress = { completed: ["01-x", "track-t1"], skipped: [], streak: 0 };
    expect(foundationDone(progress, [{ slug: "01-x" }, { slug: "02-y" }])).toBe(1);
  });
});

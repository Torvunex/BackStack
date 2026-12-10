import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { LessonMeta } from "@backstack/shared";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

import { LessonRow } from "./LessonRow";
import { SkipMode } from "./SkipMode";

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
    const html = renderToStaticMarkup(<SkipMode lang="en" lessons={lessons} completed={["a"]} skipped={[]} />);
    const first = html.split("<input")[1].split(">")[0];
    expect(first).toContain("disabled");
    expect(first).toContain("checked");
    expect(html).toContain("0 selected");
  });
  it("pre-ticks current skips and counts them", () => {
    const html = renderToStaticMarkup(<SkipMode lang="en" lessons={lessons} completed={[]} skipped={["b", "c"]} />);
    expect(html).toContain("2 selected");
    expect(html.match(/checked/g)?.length).toBe(2);
  });
  it("ignores stale skips for lessons that no longer exist or are completed", () => {
    const html = renderToStaticMarkup(
      <SkipMode lang="en" lessons={lessons} completed={["a"]} skipped={["a", "b", "gone"]} />,
    );
    // Only "b" counts; saving must not send the unknown "gone" slug back.
    expect(html).toContain("1 selected");
  });
});

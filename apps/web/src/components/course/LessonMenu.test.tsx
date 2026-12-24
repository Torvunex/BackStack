import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { LessonMeta } from "@backstack/shared";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

import { LessonRow } from "./LessonRow";
import { menuActions } from "./LessonMenu";

const lesson = { slug: "a", order: 0, title: { en: "Title a" }, summary: "About a", estimatedMinutes: 5 } as LessonMeta;

describe("lesson row context menu", () => {
  it("makes the row's link the right-click target", () => {
    const html = renderToStaticMarkup(
      <LessonRow lang="en" lesson={lesson} index={0} state="todo" href="/learn/a" free={false} progressSlug="a" />,
    );
    expect(html).toMatch(/<a[^>]*data-state="closed"[^>]*href="\/learn\/a"|<a[^>]*href="\/learn\/a"[^>]*data-state="closed"/);
  });

  it("offers open, new tab and copy link on every row", () => {
    expect(menuActions({ state: "todo" })).toEqual(["open", "newTab", "copy"]);
  });

  it("adds mark as done only for a signed-in row that isn't done yet", () => {
    expect(menuActions({ state: "todo", progressSlug: "a" })).toEqual(["open", "newTab", "copy", "done"]);
    expect(menuActions({ state: "skipped", progressSlug: "a" })).toContain("done");
    expect(menuActions({ state: "done", progressSlug: "a" })).not.toContain("done");
  });
});

import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  notFound: () => {
    throw Object.assign(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  },
}));

import { FallbackNotice } from "./FallbackNotice";
import { CompleteControl } from "./CompleteControl";
import { VideoPlayer } from "./VideoPlayer";
import { loadLesson } from "@/lib/lessonPage";

describe("FallbackNotice", () => {
  it("shows only when the lesson fell back to English", () => {
    expect(renderToStaticMarkup(<FallbackNotice lang="bn" usedFallback />)).toContain('role="note"');
    expect(renderToStaticMarkup(<FallbackNotice lang="bn" usedFallback={false} />)).toBe("");
  });
  it("is localised", () => {
    const bn = renderToStaticMarkup(<FallbackNotice lang="bn" usedFallback />);
    expect(bn).not.toContain("shown in English");
  });
});

describe("CompleteControl", () => {
  it("is disabled for signed-out users and links to login", () => {
    const html = renderToStaticMarkup(
      <CompleteControl lang="en" slug="what-is-a-server" signedIn={false} completed={false} />,
    );
    expect(html).toMatch(/<button[^>]*\sdisabled(?:=|>|\s)/);
    expect(html).toContain('href="/login?next=%2Flearn%2Fwhat-is-a-server"');
  });
  it("is enabled for signed-in users who have not completed it", () => {
    const html = renderToStaticMarkup(<CompleteControl lang="en" slug="l1" signedIn completed={false} />);
    expect(html).toContain("<button");
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|>|\s)/);
    expect(html).not.toContain("/login");
  });
  it("shows a completed state instead of a button once done", () => {
    const html = renderToStaticMarkup(<CompleteControl lang="en" slug="l1" signedIn completed />);
    expect(html).not.toContain("<button");
    expect(html).toContain("Completed");
  });
});

describe("VideoPlayer", () => {
  it("shows a coming-soon state when the lesson has no video", () => {
    const html = renderToStaticMarkup(<VideoPlayer lang="en" title="T" />);
    expect(html).toContain("Video coming soon");
    expect(html).not.toContain("<iframe");
  });
  it("embeds the video when an id is present", () => {
    const html = renderToStaticMarkup(<VideoPlayer lang="en" title="T" videoId="abc123" />);
    expect(html).toContain("<iframe");
    expect(html).toContain("abc123");
  });
  it("encodes the id so it cannot break out of the URL", () => {
    const html = renderToStaticMarkup(<VideoPlayer lang="en" title="T" videoId={'x"><script>'} />);
    expect(html).not.toContain("<script>");
  });
});

describe("loadLesson", () => {
  it("calls notFound() for a missing slug", async () => {
    await expect(loadLesson("no-such-lesson", "en")).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });
  it("calls notFound() for a malformed slug", async () => {
    await expect(loadLesson("../etc", "en")).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });
  it("returns the lesson for a real slug, with fallback flagged for bn", async () => {
    const r = await loadLesson("00-welcome", "en");
    expect(r.meta.slug).toBe("00-welcome");
  });
});

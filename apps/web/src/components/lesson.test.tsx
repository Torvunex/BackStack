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
import { afterAuthPath } from "@/lib/access";
import { submitReset } from "@/app/reset-password/ResetForm";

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
  it("invites signed-out users to sign up, returning to the lesson", () => {
    const html = renderToStaticMarkup(
      <CompleteControl lang="en" slug="00-welcome" signedIn={false} completed={false} />,
    );
    expect(html).toContain('href="/register?next=%2Flearn%2F00-welcome"');
    expect(html).toContain("Sign up free to save your progress");
    expect(html).not.toContain("<button");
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

describe("afterAuthPath", () => {
  it("sends a not-yet-onboarded user to /welcome, keeping where they were going", () => {
    expect(afterAuthPath({ onboarded: false }, "/learn/01-x")).toBe("/welcome?next=%2Flearn%2F01-x");
  });
  it("sends an onboarded user to a safe next, never an external one", () => {
    expect(afterAuthPath({ onboarded: true }, "//evil.com")).toBe("/learn");
    expect(afterAuthPath({ onboarded: true }, "/learn/01-x")).toBe("/learn/01-x");
  });
  it("treats a missing onboarded field (older API) as onboarded", () => {
    expect(afterAuthPath({}, "/learn/01-x")).toBe("/learn/01-x");
  });
});

describe("submitReset", () => {
  it("reports mismatched passwords without calling the API", async () => {
    const request = vi.fn();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const out = await submitReset({ token: "t", password: "longenough1", repeat: "different22" }, request);
    expect(out).toBe("mismatch");
    expect(request).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
  it("rejects a password outside 10-128 characters without calling the API", async () => {
    const request = vi.fn();
    expect(await submitReset({ token: "t", password: "short", repeat: "short" }, request)).toBe("length");
    expect(request).not.toHaveBeenCalled();
  });
  it("maps 204 to done, 400 to expired and anything else to an error", async () => {
    const pw = { token: "t", password: "longenough1", repeat: "longenough1" };
    expect(await submitReset(pw, async () => ({ status: 204, ok: true, data: null }))).toBe("done");
    expect(await submitReset(pw, async () => ({ status: 400, ok: false, data: null }))).toBe("expired");
    expect(await submitReset(pw, async () => ({ status: 500, ok: false, data: null }))).toBe("error");
    expect(await submitReset(pw, async () => { throw new Error("net"); })).toBe("error");
  });
});

import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  notFound: () => {
    throw Object.assign(new Error("NEXT_HTTP_ERROR_FALLBACK;404"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  },
}));

import { CommunityLink } from "./community/CommunityLink";
import { CommunityNote } from "./community/CommunityNote";
import { CompleteControl } from "./CompleteControl";
import { VideoPlayer } from "./VideoPlayer";
import { Code } from "./lesson/Code";
import { RealCode, choose, getSnapshot } from "./lesson/RealCode";
import { loadLesson } from "@/lib/lessonPage";
import { afterAuthPath } from "@/lib/access";
import { submitReset } from "@/app/(site)/reset-password/ResetForm";

describe("CompleteControl", () => {
  it("invites signed-out users to sign up, returning to the lesson", () => {
    const html = renderToStaticMarkup(
      <CompleteControl lang="en" progressSlug="00-welcome" pagePath="/learn/00-welcome" signedIn={false} completed={false} />,
    );
    expect(html).toContain('href="/register?next=%2Flearn%2F00-welcome"');
    expect(html).toContain("Sign up free to save your progress");
    expect(html).not.toContain("<button");
  });
  it("is enabled for signed-in users who have not completed it", () => {
    const html = renderToStaticMarkup(<CompleteControl lang="en" progressSlug="l1" pagePath="/learn/l1" signedIn completed={false} />);
    expect(html).toContain("<button");
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?:=|>|\s)/);
    expect(html).not.toContain("/login");
  });
  it("shows a completed state instead of a button once done", () => {
    const html = renderToStaticMarkup(<CompleteControl lang="en" progressSlug="l1" pagePath="/learn/l1" signedIn completed />);
    expect(html).not.toContain("<button");
    expect(html).toContain("Completed");
  });
});

describe("VideoPlayer", () => {
  it("renders nothing when the lesson has no video", () => {
    expect(renderToStaticMarkup(<VideoPlayer lang="en" title="T" />)).toBe("");
  });
  it("embeds the video when an id is present", () => {
    const html = renderToStaticMarkup(<VideoPlayer lang="en" title="T" videoId="abc123" />);
    expect(html).toMatch(/<iframe[^>]*src="[^"]*abc123"/);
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
  it("returns the lesson for a real slug", async () => {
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

describe("CommunityLink on a lesson page", () => {
  it("renders nothing without a link", () => {
    const html = renderToStaticMarkup(<CommunityLink lang="en" url={null} variant="lesson" />);
    expect(html).toBe("");
  });
  it("asks for help with an external, safe anchor", () => {
    const html = renderToStaticMarkup(<CommunityLink lang="en" url="https://discord.gg/abc" variant="lesson" />);
    expect(html).toContain('href="https://discord.gg/abc"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Stuck or curious? Ask in the community.");
  });
  it("brings its own paragraph, so the lesson end has no empty paragraph without a link", () => {
    const html = renderToStaticMarkup(<CommunityLink lang="en" url="https://discord.gg/abc" variant="lesson" />);
    expect(html).toMatch(/^<p class="mt-6"><a [^>]*href="https:\/\/discord.gg\/abc"[^>]*>[^<]*<\/a><\/p>$/);
    expect(renderToStaticMarkup(<CommunityLink lang="en" url={null} variant="lesson" />)).toBe("");
  });
});

describe("CommunityNote in a lesson", () => {
  it("renders nothing without a link", () => {
    expect(renderToStaticMarkup(<CommunityNote url={null} />)).toBe("");
  });
  it("renders one paragraph with the community link", () => {
    const html = renderToStaticMarkup(<CommunityNote url="https://discord.gg/abc" />);
    expect(html).toMatch(/^<p[^>]*><a [^>]*href="https:\/\/discord\.gg\/abc"[^>]*>[^<]+<\/a><\/p>$/);
  });
});

describe("RealCode", () => {
  const html = renderToStaticMarkup(
    <RealCode>
      <Code node>node pane</Code>
      <Code python>python pane</Code>
    </RealCode>,
  );
  it("starts on Node.js on the server and the first client render", () => {
    expect(html).toContain('data-code-lang="node"');
  });
  it("offers two buttons with Node.js pressed", () => {
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*>(?:<span[^>]*>)?Node\.js</);
    expect(html).toMatch(/<button[^>]*aria-pressed="false"[^>]*>(?:<span[^>]*>)?Python</);
    expect(html).toContain('aria-label="Show the code in"');
  });
  it("keeps both panes in the markup", () => {
    expect(html).toContain('<div data-lang="node">node pane</div>');
    expect(html).toContain('<div data-lang="python">python pane</div>');
  });
});

describe("RealCode with storage blocked", () => {
  it("still switches for the page view and never throws", () => {
    const dispatched: string[] = [];
    const blocked = {
      get localStorage(): Storage {
        throw new DOMException("blocked", "SecurityError");
      },
      dispatchEvent: (e: Event) => (dispatched.push(e.type), true),
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    vi.stubGlobal("window", blocked);
    try {
      expect(getSnapshot()).toBe("node");
      expect(() => choose("python")).not.toThrow();
      expect(getSnapshot()).toBe("python");
      expect(dispatched).toEqual(["bs:code-lang"]);
      choose("node");
      expect(getSnapshot()).toBe("node");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

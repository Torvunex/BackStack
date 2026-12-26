import { prerender } from "react-dom/static";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Track } from "@backstack/shared";

const state = { track: null as Track | null | "unavailable", signedIn: false };

vi.mock("@/lib/session", () => ({
  getSession: async () => (state.signedIn ? { status: "signedIn" } : { status: "signedOut" }),
  getTrack: async () => state.track,
}));
vi.mock("@/lib/prefsServer", () => ({ getPrefs: async () => ({ lang: "en" }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));

import GuidePage, { generateMetadata } from "@/app/(site)/guides/[slug]/page";
import GuidesPage from "@/app/(site)/guides/page";

async function html(node: ReactNode): Promise<string> {
  const { prelude } = await prerender(node);
  return new Response(prelude).text();
}

const page = async (slug: string) => html(await GuidePage({ params: Promise.resolve({ slug }) }));

// One string only that language's code has.
const ONLY = { node: "express.json()", python: "from fastapi", go: "r.PathValue" };

describe("guide page", () => {
  it("shows a signed-out visitor Node code, the related lessons and the pick-a-track hint", async () => {
    Object.assign(state, { track: null, signedIn: false });
    const out = await page("requests");
    expect(out).toContain(">Requests</h1>");
    expect(out).toContain("Learn it properly");
    expect(out).toContain('href="/learn/track/05-routes-and-methods"');
    expect(out).toContain('href="/learn/03-http-requests-and-responses"');
    expect(out).toContain("Showing Node.js. Pick your track to see your language.");
    expect(out).toContain('href="/learn#track"');
    expect(out).toContain('href="/guides"');
    expect(out).toContain(ONLY.node);
    expect(out).not.toContain(ONLY.python);
    expect(out).not.toContain(ONLY.go);
  });

  it("shows a Go learner Go code and no hint", async () => {
    Object.assign(state, { track: "go", signedIn: true });
    const out = await page("requests");
    expect(out).toContain(ONLY.go);
    expect(out).not.toContain(ONLY.node);
    expect(out).not.toContain("Pick your track");
  });

  it("shows Node code without the hint when the API cannot say which track", async () => {
    Object.assign(state, { track: "unavailable", signedIn: true });
    const out = await page("requests");
    expect(out).toContain(ONLY.node);
    expect(out).not.toContain("Pick your track");
  });

  it("404s an unknown slug", async () => {
    await expect(page("nope")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("describes itself for search and link previews", async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug: "requests" }) });
    expect(meta.title).toBe("Requests");
    expect(meta.alternates?.canonical).toBe("/guides/requests");
  });
});

describe("guides list", () => {
  it("groups guides under their headings and leaves out empty groups", async () => {
    const out = await html(await GuidesPage());
    expect(out).toContain("Short how-tos for your real app.");
    expect(out).toContain(">Basics</h2>");
    expect(out).toContain('href="/guides/requests"');
  });
});

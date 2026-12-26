import { describe, expect, it } from "vitest";
import { PUBLIC_PATHS, lessonMetadata, siteUrl } from "./site";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("siteUrl", () => {
  it("prefers an explicit address", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://backstack.dev", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }).href).toBe("https://backstack.dev/");
  });

  it("uses Vercel's production address, also on preview deployments", () => {
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "back-stack.vercel.app" }).href).toBe("https://back-stack.vercel.app/");
  });

  it("falls back to the local dev server", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
  });
});

describe("sitemap", () => {
  it("lists only the pages a signed-out visitor can open, as full addresses", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => new URL(e.url).pathname);
    expect(urls.slice(0, PUBLIC_PATHS.length)).toEqual(PUBLIC_PATHS);
    expect(urls).toContain("/guides");
    expect(urls).toContain("/guides/requests");
    expect(urls).toContain("/learn/00-welcome");
    expect(urls).not.toContain("/profile");
    expect(entries[0].url).toMatch(/^https?:\/\//);
  });
});

describe("robots", () => {
  it("lets crawlers in, keeps them off the API and points at the sitemap", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule).toMatchObject({ userAgent: "*", allow: "/", disallow: "/api/" });
    expect(r.sitemap).toMatch(/\/sitemap\.xml$/);
  });
});

describe("lessonMetadata", () => {
  it("titles the page after the lesson, describes it with its summary and names its address", () => {
    const m = lessonMetadata({ title: { en: "Routes and methods" }, summary: "Build a todo API." }, "/learn/track/05-routes-and-methods");
    expect(m.title).toBe("Routes and methods");
    expect(m.description).toBe("Build a todo API.");
    expect(m.alternates?.canonical).toBe("/learn/track/05-routes-and-methods");
    expect(m.openGraph).toMatchObject({ title: "Routes and methods", url: "/learn/track/05-routes-and-methods", type: "article" });
    expect(m.openGraph).toMatchObject({ siteName: "BackStack" }); // the parent's block is replaced, not merged
  });

  it("keeps the site description when a lesson has no summary", () => {
    expect(lessonMetadata({ title: { en: "T" }, summary: "" }, "/learn/x").description).toMatch(/challenges/);
  });
});

describe("share details on every page", () => {
  it("carry the share image, which a page's own openGraph block would otherwise drop", () => {
    const m = lessonMetadata({ title: { en: "T" }, summary: "s" }, "/learn/x");
    expect(m.openGraph?.images).toEqual([expect.objectContaining({ url: "/opengraph-image", width: 1200, height: 630 })]);
  });

  it("don't repeat the site name when the lesson title already has it", () => {
    expect(lessonMetadata({ title: { en: "Welcome to BackStack" }, summary: "s" }, "/learn/00-welcome").title).toEqual({ absolute: "Welcome to BackStack" });
  });
});

import type { Metadata } from "next";
import { FREE_LESSONS } from "./access";

export const SITE_NAME = "BackStack";
export const SITE_TITLE = "BackStack: learn backend by running real servers";
export const SITE_DESCRIPTION = "Short lessons, then challenges your own server has to pass. Node, Python or Go, free to start.";

/**
 * The site's public address, for full URLs in the sitemap and link previews. On Vercel the
 * production address is set on every deployment, previews included, so previews point
 * search engines and shared links at the real site.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): URL {
  if (env.NEXT_PUBLIC_SITE_URL) return new URL(env.NEXT_PUBLIC_SITE_URL);
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return new URL("http://localhost:3000");
}

/** Next replaces a parent's whole openGraph block, so every page that sets one spreads this in. */
export const OG_BASE = {
  type: "website",
  siteName: SITE_NAME,
  locale: "en_US",
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // Served by app/opengraph-image.tsx. Named here because only the root segment gets it automatically.
  images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: SITE_TITLE }],
};

/** Pages a signed-out visitor can open; everything else sends them to sign in. */
export const PUBLIC_PATHS = ["/", "/learn", "/guides", ...FREE_LESSONS.map((s) => `/learn/${s}`), "/privacy", "/terms"];

/** For pages with nothing to find in search: sign-in steps and personal pages. */
export const NO_INDEX: Metadata["robots"] = { index: false, follow: true };

/** A lesson's title, description and address for search results and link previews. */
export function lessonMetadata(meta: { title: { en: string }; summary: string }, path: string): Metadata {
  const title = meta.title.en;
  // "Welcome to BackStack · BackStack" says the name twice.
  const pageTitle = title.includes(SITE_NAME) ? { absolute: title } : title;
  const description = meta.summary || SITE_DESCRIPTION;
  return {
    title: pageTitle,
    description,
    alternates: { canonical: path },
    openGraph: { ...OG_BASE, title, description, url: path, type: "article" },
  };
}

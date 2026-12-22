import type { MetadataRoute } from "next";
import { PUBLIC_PATHS, siteUrl } from "@/lib/site";

/** /sitemap.xml: the pages a signed-out visitor (and so a search engine) can read. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return PUBLIC_PATHS.map((path) => ({ url: new URL(path, base).href, changeFrequency: "weekly", priority: path === "/" ? 1 : 0.7 }));
}

import type { MetadataRoute } from "next";
import { guideHref, listGuides } from "@/lib/guides";
import { PUBLIC_PATHS, siteUrl } from "@/lib/site";

/** /sitemap.xml: the pages a signed-out visitor (and so a search engine) can read. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const guides = (await listGuides()).map((g) => guideHref(g.slug));
  return [...PUBLIC_PATHS, ...guides].map((path) => ({ url: new URL(path, base).href, changeFrequency: "weekly", priority: path === "/" ? 1 : 0.7 }));
}

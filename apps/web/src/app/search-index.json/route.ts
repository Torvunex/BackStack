import { getLesson, listLessons } from "@/lib/content";
import { getGuide, guideKey, listGuides } from "@/lib/guides";
import { buildSearchIndex } from "@/lib/searchIndex";
import { trackKey } from "@/lib/trackCourse";
import { getTrackLesson, listTrackLessons } from "@/lib/tracks";

// Built once at build time: word lists and headings only, never lesson sentences.
export const dynamic = "force-static";

export async function GET() {
  const metas = await listLessons();
  const lessons = await Promise.all(metas.map((m) => getLesson(m.slug, "en")));
  const trackMetas = await listTrackLessons();
  const trackLessons = await Promise.all(trackMetas.map((m) => getTrackLesson(m.slug)));
  const tracks = trackLessons
    .filter((l) => l !== null)
    .map((l) => ({ meta: { ...l.meta, slug: trackKey(l.meta.slug) }, source: l.source }));
  const guideMetas = await listGuides();
  const guides = (await Promise.all(guideMetas.map((m) => getGuide(m.slug))))
    .filter((g) => g !== null)
    .map((g) => ({ meta: { slug: guideKey(g.meta.slug) }, source: g.source }));
  return Response.json(buildSearchIndex([...lessons.filter((l) => l !== null), ...tracks, ...guides]));
}

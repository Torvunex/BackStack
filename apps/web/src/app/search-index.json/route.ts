import { getLesson, listLessons } from "@/lib/content";
import { buildSearchIndex } from "@/lib/searchIndex";

// Built once at build time: word lists and headings only, never lesson sentences.
export const dynamic = "force-static";

export async function GET() {
  const metas = await listLessons();
  const lessons = await Promise.all(metas.map((m) => getLesson(m.slug, "en")));
  return Response.json(buildSearchIndex(lessons.filter((l) => l !== null)));
}

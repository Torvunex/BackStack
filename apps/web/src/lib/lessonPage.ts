import { notFound } from "next/navigation";
import { getLesson } from "./content";
import type { Lang } from "./i18n";

/** Load a lesson for rendering; an unknown or malformed slug renders the 404 page. */
export async function loadLesson(slug: string, lang: Lang, root?: string) {
  const lesson = await getLesson(slug, lang, root);
  if (!lesson) notFound();
  return lesson;
}

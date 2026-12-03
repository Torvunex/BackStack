import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxOptions } from "@/lib/mdx";
import { loadLesson } from "@/lib/lessonPage";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getUser } from "@/lib/session";
import { t } from "@/lib/i18n";
import { CompleteControl } from "@/components/CompleteControl";
import { FallbackNotice } from "@/components/FallbackNotice";
import { VideoPlayer } from "@/components/VideoPlayer";

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { lang } = await getPrefs();
  const [{ meta, source, usedFallback }, user, progress] = await Promise.all([loadLesson(slug, lang), getUser(), getProgress()]);
  const title = (lang === "bn" && meta.title.bn) || meta.title.en;
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/learn" className="text-sm underline">← {t(lang, "lesson.back")}</Link>
      <h1 className="mt-4 mb-6 text-3xl font-bold">{title}</h1>
      <FallbackNotice lang={lang} usedFallback={usedFallback} />
      <VideoPlayer lang={lang} title={title} videoId={meta.videoId} />
      <div className="lesson">
        <MDXRemote source={source} options={mdxOptions} />
      </div>
      <div className="mt-10 border-t border-neutral-200 pt-6 dark:border-neutral-800">
        <CompleteControl lang={lang} slug={meta.slug} signedIn={!!user} completed={!!progress?.completed.includes(meta.slug)} />
      </div>
    </article>
  );
}

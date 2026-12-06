import Link from "next/link";
import { redirect } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxOptions } from "@/lib/mdx";
import { loadLesson } from "@/lib/lessonPage";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession } from "@/lib/session";
import { lessonGate, loginHref, welcomeRedirect } from "@/lib/access";
import { t } from "@/lib/i18n";
import { CompleteControl } from "@/components/CompleteControl";
import { FallbackNotice } from "@/components/FallbackNotice";
import { VideoPlayer } from "@/components/VideoPlayer";
import { WakingUp } from "@/components/WakingUp";

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  const here = `/learn/${slug}`;

  // Gate before touching lesson content so locked text never reaches a signed-out response.
  const gate = lessonGate(session, slug);
  if (gate === "login") redirect(loginHref(here));
  if (gate === "waking") return <WakingUp />;
  const welcome = welcomeRedirect(session, here);
  if (welcome) redirect(welcome);

  const { lang } = await getPrefs();
  const [{ meta, source, usedFallback }, progress] = await Promise.all([loadLesson(slug, lang), getProgress()]);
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
        <CompleteControl lang={lang} slug={meta.slug} signedIn={session.status === "signedIn"} completed={!!progress?.completed.includes(meta.slug)} />
      </div>
    </article>
  );
}

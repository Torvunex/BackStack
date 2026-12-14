import Link from "next/link";
import { redirect } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxOptions } from "@/lib/mdx";
import { loadLesson } from "@/lib/lessonPage";
import { listLessons } from "@/lib/content";
import { nextInOrder, numberedCount } from "@/lib/course";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession } from "@/lib/session";
import { lessonGate, loginHref, welcomeRedirect } from "@/lib/access";
import { t } from "@/lib/i18n";
import { communityUrl } from "@/lib/community";
import { CommunityLink } from "@/components/community/CommunityLink";
import { CommunityNote } from "@/components/community/CommunityNote";
import { CompleteControl } from "@/components/CompleteControl";
import { VideoPlayer } from "@/components/VideoPlayer";
import { WakingUp } from "@/components/WakingUp";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { Code } from "@/components/lesson/Code";
import { RealCode } from "@/components/lesson/RealCode";
import { LessonPre } from "@/components/tryit/LessonPre";

/** Components lesson MDX may use. */
const lessonComponents = { RealCode, Code, CommunityNote, pre: LessonPre };

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  const here = `/learn/${slug}`;

  // Gate before touching lesson content so locked text never reaches a signed-out response.
  const gate = lessonGate(session, slug);
  if (gate === "login") redirect(loginHref(here));
  if (gate === "waking") return <WakingUp lang={(await getPrefs()).lang} />;
  const welcome = welcomeRedirect(session, here);
  if (welcome) redirect(welcome);

  const { lang } = await getPrefs();
  const [{ meta, source }, progress, lessons] = await Promise.all([
    loadLesson(slug, lang),
    getProgress(),
    listLessons(),
  ]);
  const title = meta.title.en;
  const next = nextInOrder(lessons, meta.slug);
  const nextTitle = next ? next.title.en : null;
  return (
    <article className="mx-auto max-w-[68ch]">
      <Link href="/learn" transitionTypes={[PAGE_NAV]} className="ring-focus inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
        <Icon name="arrow" className="size-3.5 rotate-180" />
        {t(lang, "lesson.back")}
      </Link>
      <header className="mt-5 mb-6">
        <p className="text-xs font-medium text-subtle">
          {/* The welcome is "Start here"; lessons 1 to 10 match the numbers in their slugs and on the map. */}
          {meta.order === 0 ? t(lang, "lesson.startHere") : t(lang, "lesson.position", { n: meta.order, total: numberedCount(lessons) })} · {t(lang, "learn.minutes", { n: meta.estimatedMinutes })}
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight">{title}</h1>
      </header>
      <VideoPlayer lang={lang} title={title} videoId={meta.videoId} />
      <div className="lesson">
        <MDXRemote source={source} options={mdxOptions} components={lessonComponents} />
      </div>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <CompleteControl lang={lang} progressSlug={meta.slug} pagePath={here} signedIn={session.status === "signedIn"} completed={!!progress?.completed.includes(meta.slug)} />
        {next && nextTitle ? (
          <Link
            href={`/learn/${next.slug}`}
            transitionTypes={[PAGE_NAV]}
            className="ring-focus inline-flex items-center gap-1.5 text-sm font-medium text-fg underline-offset-4 hover:underline"
          >
            {t(lang, "lesson.next", { title: nextTitle })}
            <Icon name="arrow" className="size-3.5" />
          </Link>
        ) : null}
      </div>
      <CommunityLink lang={lang} url={communityUrl()} variant="lesson" />
    </article>
  );
}

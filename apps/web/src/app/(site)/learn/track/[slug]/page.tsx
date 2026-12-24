import type { Metadata } from "next";
import { lessonMetadata } from "@/lib/site";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { cookies } from "next/headers";
import { trackMdxOptions } from "@/lib/mdx";
import { FLAVOR_COOKIE, parseFlavor } from "@/lib/codeFlavor";
import { getTrackLesson, listTrackLessons } from "@/lib/tracks";
import { nextInOrder } from "@/lib/course";
import { trackHref, trackKey, trackMinutes } from "@/lib/trackCourse";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession, getTrack } from "@/lib/session";
import { lessonGate, loginHref, welcomeRedirect } from "@/lib/access";
import { t } from "@/lib/i18n";
import { communityUrl } from "@/lib/community";
import { CommunityLink } from "@/components/community/CommunityLink";
import { CompleteControl } from "@/components/CompleteControl";
import { WakingUp } from "@/components/WakingUp";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { trackComponents, trackForPage } from "@/components/track/trackMdx";
import { FlavorRoot, FlavorSwitch } from "@/components/track/FlavorSwitch";
import { TrackChooser } from "@/components/track/TrackChooser";
import { ChallengeNote } from "@/components/track/ChallengeNote";
import { PracticeQuiz } from "@/components/track/PracticeQuiz";
import { headingComponents } from "@/components/lesson/Headings";
import { OnThisPage } from "@/components/lesson/OnThisPage";
import { LessonFinish } from "@/components/lesson/LessonFinish";
import { headingsFromSource } from "@/lib/lessonHeadings";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lesson = await getTrackLesson(slug);
  return lesson ? lessonMetadata(lesson.meta, `/learn/track/${slug}`) : {};
}

export default async function TrackLessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  const here = `/learn/track/${slug}`;

  // Gate before touching lesson content so track text never reaches a signed-out response.
  const gate = lessonGate(session, trackKey(slug));
  if (gate === "login") redirect(loginHref(here));
  if (gate === "waking") return <WakingUp lang={(await getPrefs()).lang} />;
  const welcome = welcomeRedirect(session, here);
  if (welcome) redirect(welcome);

  const lesson = await getTrackLesson(slug);
  if (!lesson) notFound();
  const { meta, source } = lesson;

  const [{ lang }, track, progress, lessons] = await Promise.all([getPrefs(), getTrack(), getProgress(), listTrackLessons()]);
  const shown = trackForPage(track);
  const title = meta.title.en;

  const back = (
    <Link href="/learn#track" transitionTypes={[PAGE_NAV]} className="ring-focus inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
      <Icon name="arrow" className="size-3.5 rotate-180" />
      {t(lang, "lesson.back")}
    </Link>
  );

  if (!shown) {
    return (
      <article className="mx-auto max-w-[68ch]">
        {back}
        <header className="mt-5">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        </header>
        <TrackChooser
          lang={lang}
          current={null}
          unavailable={track === "unavailable"}
          variant="prompt"
          signedIn={session.status === "signedIn"}
          lessonCount={lessons.length}
          hours={Math.round(trackMinutes(lessons) / 60)}
        />
      </article>
    );
  }

  const position = lessons.findIndex((l) => l.slug === meta.slug) + 1;
  const next = nextInOrder(lessons, meta.slug);
  const key = trackKey(meta.slug);
  const headings = headingsFromSource(source);
  const [options, flavor] = await Promise.all([trackMdxOptions(shown), cookies().then((c) => parseFlavor(c.get(FLAVOR_COOKIE)?.value))]);
  const body = <MDXRemote source={source} options={options} components={{ ...trackComponents(shown), ...headingComponents() }} />;
  return (
    <div className="xl:mx-auto xl:grid xl:max-w-[calc(68ch+15rem)] xl:grid-cols-[minmax(0,68ch)_12rem] xl:gap-12">
    <article className="mx-auto max-w-[68ch] xl:mx-0">
      {back}
      <header className="mt-5 mb-6">
        <p className="text-xs font-medium text-subtle">
          {t(lang, "track.position", { s: meta.section, n: position, total: lessons.length })} · {t(lang, "learn.minutes", { n: meta.estimatedMinutes })}
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight">{title}</h1>
      </header>
      {shown === "node" ? (
        // The whole lesson follows one TypeScript / JavaScript choice; the top switch sets it before the first command.
        <FlavorRoot initial={flavor}>
          <FlavorSwitch lang={lang} label />
          <div className="lesson">{body}</div>
        </FlavorRoot>
      ) : (
        <div className="lesson">{body}</div>
      )}
      <ChallengeNote lang={lang} slugs={meta.challenges ?? []} />
      <PracticeQuiz lang={lang} questions={meta.quiz} />
      <LessonFinish
        lang={lang}
        complete={
          <CompleteControl
            lang={lang}
            progressSlug={key}
            pagePath={here}
            signedIn={session.status === "signedIn"}
            completed={!!progress?.completed.includes(key)}
          />
        }
        next={next ? { href: trackHref(next.slug), title: next.title.en, summary: next.summary, minutes: next.estimatedMinutes } : null}
      />
      <CommunityLink lang={lang} url={communityUrl()} variant="lesson" />
    </article>
    <aside className="hidden xl:block">
      <OnThisPage lang={lang} headings={headings} />
    </aside>
    </div>
  );
}

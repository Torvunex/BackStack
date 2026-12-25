import { redirect } from "next/navigation";
import { listLessons } from "@/lib/content";
import { listTrackLessons } from "@/lib/tracks";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession, getTrack } from "@/lib/session";
import { isFree, lessonLink, welcomeRedirect } from "@/lib/access";
import { courseMinutes, numbered, numberedCount, roundedMinutes, rowStates } from "@/lib/course";
import { asTrackProgress, continueTarget, foundationDone, foundationOnly, toSkipRows, trackLessonCount, trackMinutes } from "@/lib/trackCourse";
import { openStageId, stageSummaries } from "@/lib/courseMap";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { LessonRow } from "@/components/course/LessonRow";
import { SkipMode } from "@/components/course/SkipMode";
import { mapNotices } from "@/components/course/mapNotices";
import { TrackChooser } from "@/components/track/TrackChooser";
import { TrackSections } from "@/components/track/TrackSections";
import { CourseMap } from "@/components/course/CourseMap";
import { ContinueCard } from "@/components/course/ContinueCard";
import { FoldedSection } from "@/components/course/FoldedSection";
import { WakingNote } from "@/components/course/WakingNote";
import type { Metadata } from "next";
import { OG_BASE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Learn",
  description: "Every BackStack lesson in order: Foundations first, then your Node, Python or Go track.",
  alternates: { canonical: "/learn" },
  openGraph: { ...OG_BASE, title: "Learn", description: "Every BackStack lesson in order: Foundations first, then your Node, Python or Go track.", url: "/learn" },
};

type Params = { mode?: string | string[]; list?: string | string[] };

export default async function Learn({ searchParams }: { searchParams: Promise<Params> }) {
  const [{ mode, list }, session] = await Promise.all([searchParams, getSession()]);
  const welcome = welcomeRedirect(session, "/learn");
  if (welcome) redirect(welcome);

  const [{ lang }, lessons, trackLessons, progress, trackChoice] = await Promise.all([
    getPrefs(),
    listLessons(),
    listTrackLessons(),
    getProgress(),
    getTrack(),
  ]);
  const signedOut = session.status === "signedOut";
  const track = trackChoice === "unavailable" ? null : trackChoice;
  const { banner, progressNote, signedInBar, skipping } = mapNotices(session, progress, mode);
  const trackSkipping = skipping && list === "track";
  const foundation = progress ? foundationOnly(progress) : null;
  const stateOf = rowStates(lessons, foundation);
  // The map, the continue card and the folds only appear once there is a whole course to find your way in.
  const mapped = !!track && signedInBar && !!progress;
  const stages = mapped ? stageSummaries(lessons, trackLessons, progress) : [];
  const openId = mapped ? openStageId(lessons, trackLessons, progress) : null;
  const next = mapped ? continueTarget({ lessons, trackLessons, track, progress }) : null;
  const foundationRows = (
    <ol className={mapped ? "border-t border-border" : "mt-5 border-t border-border"}>
      {lessons.map((l, i) => (
        <LessonRow
          key={l.slug}
          lang={lang}
          lesson={l}
          index={i}
          state={stateOf(l.slug)}
          href={lessonLink(l.slug, signedOut)}
          free={signedOut && isFree(l.slug)}
          progressSlug={signedOut ? undefined : l.slug}
        />
      ))}
    </ol>
  );

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-[26px] font-bold text-fg">{t(lang, skipping ? "skip.title" : mapped ? "learn.courseTitle" : "learn.title")}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {skipping
          ? t(lang, trackSkipping ? "nav.track" : "learn.title")
          : mapped && track
            ? t(lang, "learn.courseLead", { track: t(lang, `track.${track}`) })
            : `${t(lang, "learn.subtitle")} · ${t(lang, "learn.minutes", { n: roundedMinutes(courseMinutes(lessons)) })}`}
      </p>

      {skipping && progress ? (
        <div className="mt-5">
          {trackSkipping ? (
            <SkipMode
              lang={lang}
              lessons={toSkipRows(asTrackProgress(trackLessons))}
              completed={progress.completed}
              skipped={progress.skipped}
              scope="track"
              backHref="/learn#track"
            />
          ) : (
            <SkipMode
              lang={lang}
              lessons={toSkipRows(lessons)}
              completed={foundation?.completed ?? []}
              skipped={foundation?.skipped ?? []}
              scope="foundation"
              backHref="/learn"
            />
          )}
        </div>
      ) : (
        <>
          {banner ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 text-[13px] text-fg">
              <span>{t(lang, "learn.banner")}</span>
              <Button variant="primary" size="sm" href="/register?next=/learn">
                {t(lang, "learn.signUp")}
              </Button>
            </div>
          ) : null}
          {signedInBar && progress ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
              <span>{t(lang, "learn.progress", { done: foundationDone(progress, numbered(lessons)), total: numberedCount(lessons) })}</span>
              <Button variant="quiet" size="sm" href="/learn?mode=skip">
                {t(lang, "learn.skipLink")}
              </Button>
            </div>
          ) : null}
          {progressNote ? <WakingNote lang={lang} /> : null}
          {next ? <ContinueCard lang={lang} href={next.href} title={next.title} /> : null}
          {mapped ? (
            <>
              <CourseMap lang={lang} stages={stages} currentId={openId} />
              <div className="mt-6">
                <FoldedSection
                  id="foundations"
                  title={t(lang, "learn.title")}
                  done={stages[0].done}
                  total={stages[0].total}
                  open={openId === "foundations"}
                >
                  {foundationRows}
                </FoldedSection>
              </div>
            </>
          ) : (
            foundationRows
          )}

          <section id="track" aria-labelledby="track-heading" className="mt-14 scroll-mt-20">
            <p className="text-xs font-semibold uppercase tracking-wide text-subtle">{t(lang, "nav.track")}</p>
            <h2 id="track-heading" className="mt-1 text-xl font-bold text-fg">{t(lang, "track.choose")}</h2>
            <p className="mt-1.5 text-sm text-muted">{t(lang, "track.chooseLead")}</p>
            <div className="mt-5">
              <TrackChooser
                lang={lang}
                current={track}
                unavailable={trackChoice === "unavailable"}
                variant="cards"
                signedIn={session.status === "signedIn"}
                lessonCount={trackLessons.length}
                hours={Math.round(trackMinutes(trackLessons) / 60)}
              />
            </div>
            {track && signedInBar && progress ? (
              <>
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
                  <span>
                    {t(lang, "track.progress", { done: trackLessonCount(progress, trackLessons), total: trackLessons.length })}
                  </span>
                  <Button variant="quiet" size="sm" href="/learn?mode=skip&list=track">
                    {t(lang, "learn.skipLink")}
                  </Button>
                </div>
                <TrackSections lang={lang} lessons={trackLessons} progress={progress} openId={openId} />
              </>
            ) : null}
          </section>
        </>
      )}
    </section>
  );
}

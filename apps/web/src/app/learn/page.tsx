import { redirect } from "next/navigation";
import { listLessons } from "@/lib/content";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession } from "@/lib/session";
import { isFree, loginHref, welcomeRedirect } from "@/lib/access";
import { courseMinutes, nextUp, roundedMinutes } from "@/lib/course";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { LessonRow, type RowState } from "@/components/course/LessonRow";
import { SkipMode } from "@/components/course/SkipMode";
import { mapNotices } from "@/components/course/mapNotices";

export default async function Learn({ searchParams }: { searchParams: Promise<{ mode?: string | string[] }> }) {
  const [{ mode }, session] = await Promise.all([searchParams, getSession()]);
  const welcome = welcomeRedirect(session, "/learn");
  if (welcome) redirect(welcome);

  const [{ lang }, lessons, progress] = await Promise.all([getPrefs(), listLessons(), getProgress()]);
  const signedOut = session.status === "signedOut";
  const done = new Set(progress?.completed ?? []);
  const skipped = new Set(progress?.skipped ?? []);
  const next = progress ? nextUp(lessons, progress.completed, progress.skipped) : null;
  const { banner, progressNote, signedInBar, skipping } = mapNotices(session, progress, mode);

  const stateOf = (slug: string): RowState =>
    !progress ? "todo" : done.has(slug) ? "done" : skipped.has(slug) ? "skipped" : next?.slug === slug ? "next" : "todo";

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-[26px] font-bold text-fg">{t(lang, skipping ? "skip.title" : "learn.title")}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {skipping
          ? t(lang, "learn.title")
          : `${t(lang, "learn.subtitle")} · ${t(lang, "learn.minutes", { n: roundedMinutes(courseMinutes(lessons)) })}`}
      </p>

      {skipping && progress ? (
        <div className="mt-5">
          <SkipMode lang={lang} lessons={lessons} completed={progress.completed} skipped={progress.skipped} />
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
              <span>{t(lang, "learn.progress", { done: done.size, total: lessons.length })}</span>
              <Button variant="quiet" size="sm" href="/learn?mode=skip">
                {t(lang, "learn.skipLink")}
              </Button>
            </div>
          ) : null}
          {progressNote ? (
            <p role="note" className="mt-5 text-sm text-muted">{t(lang, "learn.progressUnavailable")}</p>
          ) : null}
          <ol className="mt-5 space-y-2.5">
            {lessons.map((l, i) => {
              const href = `/learn/${l.slug}`;
              return (
                <LessonRow
                  key={l.slug}
                  lang={lang}
                  lesson={l}
                  index={i}
                  state={stateOf(l.slug)}
                  href={signedOut && !isFree(l.slug) ? loginHref(href) : href}
                  free={signedOut && isFree(l.slug)}
                />
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

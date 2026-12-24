import type { TrackLessonMeta } from "@backstack/shared";
import { LessonRow } from "@/components/course/LessonRow";
import { FoldedSection } from "@/components/course/FoldedSection";
import { rowStates } from "@/lib/course";
import { t, type Lang } from "@/lib/i18n";
import type { Progress } from "@/lib/session";
import { asTrackProgress, SECTION_KEYS, trackHref, trackKey } from "@/lib/trackCourse";

const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** The track's lessons grouped under their section headings. With `openId`, each section folds and only that one starts open. */
export function TrackSections({
  lang,
  lessons,
  progress,
  openId,
}: {
  lang: Lang;
  lessons: TrackLessonMeta[];
  progress: Pick<Progress, "completed" | "skipped"> | null;
  openId?: string | null;
}) {
  const finished = new Set(progress ? [...progress.completed, ...progress.skipped] : []);
  const stateOf = rowStates(asTrackProgress(lessons), progress);
  const ordered = [...lessons].sort((a, b) => a.order - b.order);
  return (
    <div>
      {SECTIONS.map((n) => {
        const inSection = ordered.filter((l) => l.section === n);
        if (inSection.length === 0) return null;
        const rows = (
          <ol className="mt-2 border-t border-border">
            {inSection.map((l) => (
              <LessonRow
                key={l.slug}
                lang={lang}
                lesson={l}
                index={ordered.indexOf(l) + 1}
                state={stateOf(trackKey(l.slug))}
                href={trackHref(l.slug)}
                free={false}
                progressSlug={progress ? trackKey(l.slug) : undefined}
              />
            ))}
          </ol>
        );
        if (openId !== undefined) {
          const id = `section-${n}`;
          return (
            <FoldedSection
              key={n}
              id={id}
              title={t(lang, "track.sectionLabel", { n, name: t(lang, SECTION_KEYS[n]) })}
              done={inSection.filter((l) => finished.has(trackKey(l.slug))).length}
              total={inSection.length}
              open={openId === id}
            >
              {rows}
            </FoldedSection>
          );
        }
        return (
          <div key={n} className="mt-8 first:mt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-subtle">
              {t(lang, "track.sectionLabel", { n, name: t(lang, SECTION_KEYS[n]) })}
            </h3>
            {rows}
          </div>
        );
      })}
    </div>
  );
}

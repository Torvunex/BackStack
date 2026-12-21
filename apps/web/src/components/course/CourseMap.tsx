import type { Stage } from "@/lib/courseMap";
import { SECTION_KEYS } from "@/lib/trackCourse";
import { Icon } from "@/components/sidebar/parts";
import { t, type Lang } from "@/lib/i18n";

export const stageName = (lang: Lang, section: number) =>
  section === 0 ? t(lang, "learn.title") : t(lang, SECTION_KEYS[section as keyof typeof SECTION_KEYS]);

/** Foundations and the track sections as a grid of stops, each linking to its folded section below. */
export function CourseMap({ lang, stages, currentId }: { lang: Lang; stages: Stage[]; currentId: string | null }) {
  return (
    <nav aria-label={t(lang, "learn.map")} className="mt-6">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {stages.map((s) => {
          const current = s.id === currentId;
          const finished = s.total > 0 && s.done === s.total;
          const pct = s.total === 0 ? 0 : Math.round((s.done / s.total) * 100);
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={current ? "step" : undefined}
                className={`ring-focus block rounded-lg border px-3 py-2.5 transition-colors hover:bg-surface-2 ${
                  current ? "border-accent bg-surface" : "border-border"
                }`}
              >
                <span className="block truncate text-[13px] font-medium text-fg">{stageName(lang, s.section)}</span>
                <span className="mt-2 flex items-center gap-2">
                  <span aria-hidden="true" className="block h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="flex flex-none items-center gap-1 text-xs text-subtle tabular-nums">
                    {finished ? <Icon name="check" className="size-3 text-accent-text" /> : null}
                    {s.done}/{s.total}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

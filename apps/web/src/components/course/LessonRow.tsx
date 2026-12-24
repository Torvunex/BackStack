import Link from "next/link";
import type { LessonMeta } from "@backstack/shared";
import { PAGE_NAV } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import { Icon } from "@/components/sidebar/parts";
import { LessonMenu } from "./LessonMenu";
import type { RowState } from "@/lib/course";
import { t, type Lang } from "@/lib/i18n";

export type { RowState };

/** The 22 px numbered circle shared by the map rows and the skip list. */
export function NumberCircle({ index, state }: { index: number; state: RowState }) {
  const filled = state === "done" ? "border-fg bg-fg text-bg" : state === "next" ? "border-fg text-fg" : "border-border-strong text-muted";
  return (
    <span className={`grid size-[22px] flex-none place-items-center rounded-full border text-[10.5px] font-medium ${filled}`}>
      {state === "done" ? <Icon name="check" className="size-3" /> : index}
    </span>
  );
}

/** One status tag per row: done / skipped / next win over the free-preview tag. */
export function RowTag({ lang, state, free }: { lang: Lang; state: RowState; free: boolean }) {
  if (state === "done") return <Tag tone="done">{t(lang, "tag.done")}</Tag>;
  if (state === "skipped") return <Tag tone="skipped">{t(lang, "tag.skipped")}</Tag>;
  if (state === "next") return <Tag tone="next">{t(lang, "tag.next")}</Tag>;
  return free ? <Tag tone="free">{t(lang, "tag.free")}</Tag> : null;
}

export function LessonRow({
  lang,
  lesson,
  index,
  state,
  href,
  free,
  progressSlug,
}: {
  lang: Lang;
  lesson: Pick<LessonMeta, "title" | "summary" | "estimatedMinutes">;
  index: number;
  state: RowState;
  href: string;
  free: boolean;
  /** The slug progress is saved under, for a signed-in reader; adds "Mark as complete" to the right-click menu. */
  progressSlug?: string;
}) {
  const title = lesson.title.en;
  return (
    <li className="fade-up" style={{ "--i": index } as React.CSSProperties}>
      <LessonMenu lang={lang} href={href} state={state} progressSlug={progressSlug}>
        <Link
          href={href}
          transitionTypes={[PAGE_NAV]}
          className="group ring-focus grid grid-cols-[2rem_1fr_auto] items-start gap-x-4 rounded-lg border-b border-border px-3 py-5 transition-colors hover:bg-surface-2"
        >
          <span aria-hidden="true" className="pt-0.5 text-sm text-subtle tabular-nums">
            {state === "done" ? <Icon name="check" className="size-4 text-fg" /> : String(index).padStart(2, "0")}
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-fg transition-colors group-hover:text-accent-text">{title}</span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted">{lesson.summary}</span>
          </span>
          <span className="flex flex-none flex-col items-end gap-1.5 text-xs text-subtle">
            <span className="flex items-center gap-2.5">
              <RowTag lang={lang} state={state} free={free} />
              {t(lang, "learn.minutes", { n: lesson.estimatedMinutes })}
            </span>
            <span aria-hidden="true" className="inline-flex items-center gap-1 text-[13px] font-medium text-fg">
              {t(lang, state === "done" ? "learn.review" : "learn.start")}
              <Icon name="arrow" className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </span>
        </Link>
      </LessonMenu>
    </li>
  );
}

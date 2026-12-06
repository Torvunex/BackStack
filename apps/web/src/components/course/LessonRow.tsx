import Link from "next/link";
import type { LessonMeta } from "@backstack/shared";
import { PAGE_NAV } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import { Icon } from "@/components/sidebar/parts";
import { t, type Lang } from "@/lib/i18n";

export type RowState = "done" | "skipped" | "next" | "todo";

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
}: {
  lang: Lang;
  lesson: LessonMeta;
  index: number;
  state: RowState;
  href: string;
  free: boolean;
}) {
  const title = (lang === "bn" && lesson.title.bn) || lesson.title.en;
  return (
    <li className="fade-up" style={{ "--i": index } as React.CSSProperties}>
      <Link
        href={href}
        transitionTypes={[PAGE_NAV]}
        className="lift ring-focus flex items-center gap-3.5 rounded-xl border border-border bg-surface px-4 py-3.5 hover:border-accent"
      >
        <NumberCircle index={index} state={state} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-fg">{title}</span>
          <span className="mt-0.5 block text-[12.5px] text-muted">{lesson.summary}</span>
        </span>
        <span className="flex flex-none items-center gap-2.5 text-xs text-subtle">
          <RowTag lang={lang} state={state} free={free} />
          {t(lang, "learn.minutes", { n: lesson.estimatedMinutes })}
        </span>
      </Link>
    </li>
  );
}

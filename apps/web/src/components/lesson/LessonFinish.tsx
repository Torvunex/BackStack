import Link from "next/link";
import type { ReactNode } from "react";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { t, type Lang } from "@/lib/i18n";
import { NextLessonPreview } from "./NextLessonPreview";

/** The end of a lesson: mark it complete and go on, in one card. */
export function LessonFinish({
  lang,
  complete,
  next,
}: {
  lang: Lang;
  complete: ReactNode;
  /** With a summary and length, hovering the link previews the next lesson. */
  next: { href: string; title: string; summary?: string; minutes?: number } | null;
}) {
  const link = next ? (
    <Link
      href={next.href}
      transitionTypes={[PAGE_NAV]}
      className="group ring-focus flex min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-right transition-colors hover:bg-surface-2"
    >
      <span className="min-w-0">
        <span className="block text-xs text-muted">{t(lang, "lesson.nextLabel")}</span>
        <span className="block truncate text-[15px] font-semibold text-fg">{next.title}</span>
      </span>
      <Icon name="arrow" className="size-4 flex-none text-fg transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  ) : null;

  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4">
      <div>{complete}</div>
      {next && link && next.summary && next.minutes ? (
        <NextLessonPreview lang={lang} title={next.title} summary={next.summary} minutes={next.minutes}>
          {link}
        </NextLessonPreview>
      ) : (
        link
      )}
    </div>
  );
}

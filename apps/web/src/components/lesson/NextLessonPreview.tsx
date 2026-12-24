"use client";
import type { ReactElement } from "react";
import { HoverCard } from "@animate-ui/react/primitives/radix-ui/hover-card";
import { t, type Lang } from "@/lib/i18n";

/**
 * Hovering (or focusing) the "Next lesson" link shows that lesson's summary and length in a small
 * card (Animate UI's Radix hover card). Touch screens skip it and just follow the link.
 */
export function NextLessonPreview({
  lang,
  title,
  summary,
  minutes,
  children,
}: {
  lang: Lang;
  title: string;
  summary: string;
  minutes: number;
  children: ReactElement;
}) {
  return (
    <HoverCard.Root openDelay={250} closeDelay={100}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          align="end"
          sideOffset={8}
          className="z-50 w-72 origin-(--radix-hover-card-content-transform-origin) rounded-xl border border-border bg-bg p-3.5 text-sm shadow-md outline-none"
        >
          <p className="text-xs text-subtle">
            {t(lang, "lesson.nextLabel")} · {t(lang, "learn.minutes", { n: minutes })}
          </p>
          <p className="mt-1 font-semibold text-fg">{title}</p>
          <p className="mt-1 leading-relaxed text-muted">{summary}</p>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

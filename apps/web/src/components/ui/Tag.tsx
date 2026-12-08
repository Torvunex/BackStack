import type { ReactNode } from "react";

export type TagTone = "done" | "skipped" | "next" | "free" | "suggested";

// Only `free` carries the accent; everything else stays in the neutral greys.
const tones: Record<TagTone, string> = {
  done: "border-border-strong text-muted",
  skipped: "border-dashed border-border-strong text-subtle",
  next: "border-fg bg-fg text-bg",
  suggested: "border-fg bg-fg text-bg",
  free: "border-accent text-accent-text",
};

/** Small status pill used on lesson rows and choices. */
export function Tag({ tone, children }: { tone: TagTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-[7px] py-px text-[10px] font-medium leading-[1.6] ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

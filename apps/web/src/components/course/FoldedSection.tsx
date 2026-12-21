import type { ReactNode } from "react";
import { Icon } from "@/components/sidebar/parts";

/** A course section that folds to its heading. Native details: no client state, keyboard ready. */
export function FoldedSection({
  id,
  title,
  done,
  total,
  open,
  children,
}: {
  id: string;
  title: string;
  done: number;
  total: number;
  open: boolean;
  children: ReactNode;
}) {
  return (
    <details id={id} open={open} className="group scroll-mt-20 border-b border-border">
      <summary className="ring-focus flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-4 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <Icon name="arrow" className="size-3.5 flex-none text-subtle transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        <span className="flex-1 text-[15px] font-semibold text-fg">{title}</span>
        <span className="text-xs text-subtle tabular-nums">
          {done}/{total}
        </span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

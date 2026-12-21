"use client";
import { useEffect, useState, type ReactNode } from "react";
import { transition } from "@animate-ui/react/utils/motion";
import { Icon } from "@/components/sidebar/parts";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

// Closing: the height folds on transition.disclosure as usual, but the panel's own fade and
// blur wait until the rows have left (globals.css), so the eye sees them go, not a blank gap.
const ease = [...transition.disclosure.ease] as [number, number, number, number];
const closeTransition = {
  duration: transition.disclosure.duration,
  ease,
  opacity: { duration: 0.12, delay: 0.23, ease },
  filter: { duration: 0.12, delay: 0.23, ease },
};

/**
 * A course section that folds to its heading, on Animate UI's Radix Collapsible: the rows'
 * height and opacity glide open and shut, and `.fold-body` (globals.css) cascades them in,
 * and back out from the last row when it closes.
 * A #link to its id (on load, on hash change, or clicked again) opens it.
 */
export function FoldedSection({
  id,
  title,
  done,
  total,
  open: startOpen,
  children,
}: {
  id: string;
  title: string;
  done: number;
  total: number;
  open: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);

  useEffect(() => {
    const target = (hash: string) => hash.length > 1 && decodeURIComponent(hash.slice(1)) === id;
    const onHash = () => {
      if (target(window.location.hash)) setOpen(true);
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (a && target(a.getAttribute("href") ?? "")) setOpen(true);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, [id]);

  return (
    <Collapsible id={id} open={open} onOpenChange={setOpen} className="group scroll-mt-20 border-b border-border">
      <CollapsibleTrigger className="ring-focus flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-4 text-left hover:bg-surface-2">
        <Icon
          name="arrow"
          className="size-3.5 flex-none text-subtle transition-transform duration-(--dur-disclosure) ease-(--ease-disclosure) group-data-[state=open]:rotate-90 motion-reduce:transition-none"
        />
        <span className="flex-1 text-[15px] font-semibold text-fg">{title}</span>
        <span className="text-xs text-subtle tabular-nums">
          {done}/{total}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent exitTransition={closeTransition}>
        <div className="fold-body pb-4">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

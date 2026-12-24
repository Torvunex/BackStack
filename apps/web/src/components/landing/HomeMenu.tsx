"use client";
// The home page's links on narrow screens, where the inline Learn / Lab / Review list is hidden.
// A bottom drawer (Animate UI's Radix drawer): swipe it down, tap outside or press Escape to close.
import Link from "next/link";
import { useState } from "react";
import { Drawer } from "@animate-ui/react/primitives/radix-ui/drawer";
import { Icon } from "@/components/sidebar/parts";
import { Ripple } from "@/components/ui/ripple";

const link = "ring-focus flex items-center justify-between rounded-lg px-3 py-3 text-[15px] text-fg hover:bg-surface-2";

export function HomeMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Drawer.Root open={open} onOpenChange={setOpen} direction="bottom">
      <Drawer.Trigger asChild>
        <Ripple
          type="button"
          aria-label="Menu"
          className="ring-focus press-colors -ml-1.5 grid size-8 flex-none place-items-center rounded-[7px] text-muted hover:bg-surface-2 hover:text-fg sm:hidden"
        >
          <Icon name="menu" className="size-[18px]" />
        </Ripple>
      </Drawer.Trigger>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/50 supports-backdrop-filter:backdrop-blur-xs sm:hidden" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl border-t border-border bg-bg pb-[max(1rem,env(safe-area-inset-bottom))] outline-none sm:hidden">
          <Drawer.Handle className="mx-auto mt-3 mb-1 h-1.5 w-12 rounded-full bg-border-strong" />
          <Drawer.Title className="px-6 pt-2 pb-1 text-xs font-medium text-subtle">Menu</Drawer.Title>
          <Drawer.Description className="sr-only">Pages on BackStack</Drawer.Description>
          <ul className="flex flex-col px-3 pb-2">
            <li>
              <Link href="/learn" onClick={close} className={link}>
                Learn
                <Icon name="arrow" className="size-4 text-subtle" />
              </Link>
            </li>
            <li>
              <Link href="/lab" onClick={close} className={link}>
                Lab
                <Icon name="arrow" className="size-4 text-subtle" />
              </Link>
            </li>
            <li className="flex items-center gap-1.5 px-3 py-3 text-[15px] text-muted">
              Review <span className="rounded-full border border-border px-1.5 text-[11px] text-subtle">Soon</span>
            </li>
          </ul>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

"use client";
// The home page's links on narrow screens, where the inline Learn / Lab / Review list is hidden.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/sidebar/parts";
import { Ripple } from "@/components/ui/ripple";

const PANEL_ID = "home-menu";

export function HomeMenu() {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    // A tap anywhere outside the button and the panel closes it.
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <>
      <Ripple
        ref={buttonRef}
        type="button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls={PANEL_ID}
        onClick={() => setOpen((o) => !o)}
        className="ring-focus press-colors -ml-1.5 grid size-8 flex-none place-items-center rounded-[7px] text-muted hover:bg-surface-2 hover:text-fg sm:hidden"
      >
        <Icon name={open ? "close" : "menu"} className="size-[18px]" />
      </Ripple>
      {open ? (
        <div ref={panelRef} id={PANEL_ID} className="absolute inset-x-0 top-full border-b border-border bg-bg sm:hidden">
          <ul className="mx-auto flex max-w-6xl flex-col px-3 py-2 text-[15px]">
            <li>
              <Link href="/learn" onClick={close} className="ring-focus block rounded-md px-2 py-2.5 text-fg hover:bg-surface-2">
                Learn
              </Link>
            </li>
            <li>
              <Link href="/lab" onClick={close} className="ring-focus block rounded-md px-2 py-2.5 text-fg hover:bg-surface-2">
                Lab
              </Link>
            </li>
            <li className="flex items-center gap-1.5 px-2 py-2.5 text-muted">
              Review <span className="rounded-full border border-border px-1.5 text-[11px] text-subtle">Soon</span>
            </li>
          </ul>
        </div>
      ) : null}
    </>
  );
}

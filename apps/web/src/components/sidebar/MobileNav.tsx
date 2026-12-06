"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PAGE_NAV } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";
import { Icon, LogoMark } from "./parts";

const DRAWER_ID = "sidebar-drawer";
const DESKTOP = "(min-width: 48rem)";
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

const focusables = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);

/**
 * Wraps the sidebar. From 768px up it is just the sticky left column. Below
 * that it becomes a drawer behind a top bar with a menu button: the scrim,
 * Escape and a route change close it, Tab stays inside while it is open, and
 * focus goes back to the menu button afterwards.
 */
export function MobileNav({ lang, children }: { lang: Lang; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Close on navigation (adjusting state during render, not in an effect).
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    focusables(drawer)[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return; // e.g. Escape already closed the account menu
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables(drawer);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !drawer.contains(active);
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    };
    // Growing past the breakpoint turns the drawer back into the sidebar.
    const desktop = window.matchMedia(DESKTOP);
    const onResize = () => desktop.matches && setOpen(false);

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onResize);
      buttonRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-2.5 border-b border-border bg-bg px-3.5 py-2.5 md:hidden">
        <button
          ref={buttonRef}
          type="button"
          aria-label={t(lang, "sidebar.openMenu")}
          aria-expanded={open}
          aria-controls={DRAWER_ID}
          onClick={() => setOpen(true)}
          className="ring-focus grid size-8 place-items-center rounded-[7px] text-muted hover:bg-surface-2 hover:text-fg"
        >
          <Icon name="menu" className="size-[18px]" />
        </button>
        <Link href="/" transitionTypes={[PAGE_NAV]} className="ring-focus flex items-center gap-2 rounded-md text-[15px] font-bold">
          <LogoMark />
          {t(lang, "brand")}
        </Link>
      </header>

      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={
          "fixed inset-0 z-40 bg-black/45 motion-safe:transition-opacity motion-safe:duration-(--dur) md:hidden " +
          (open ? "opacity-100" : "pointer-events-none opacity-0")
        }
      />

      <div
        ref={drawerRef}
        id={DRAWER_ID}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-label={open ? t(lang, "sidebar.menu") : undefined}
        // A link to the page already shown changes no route, so close on any link click too.
        onClick={(e) => open && (e.target as Element).closest("a[href]") && setOpen(false)}
        className={
          "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:overflow-y-auto max-md:shadow-[10px_0_30px_rgb(0_0_0/0.3)] " +
          "max-md:motion-safe:duration-(--dur) max-md:motion-safe:ease-(--ease-out) " +
          "md:sticky md:top-0 md:h-dvh md:flex-none " +
          // Visibility only transitions on close (it hides after the slide-out); on open it
          // must flip at once so focus can move into the drawer.
          (open
            ? "max-md:motion-safe:transition-[translate]"
            : "max-md:invisible max-md:-translate-x-full max-md:motion-safe:transition-[translate,visibility]")
        }
      >
        {children}
      </div>
    </>
  );
}

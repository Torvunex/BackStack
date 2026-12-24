"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { PAGE_NAV } from "@/components/ui/Button";
import { t, type Lang, type Theme } from "@/lib/i18n";
import { saveSidebarCollapsed } from "@/lib/prefs";
import type { SearchItem } from "@/lib/search";
import { LabPanel } from "../lab/LabPanel";
import type { PanelPass } from "../lab/panel";
import { Icon, LogoMark } from "../sidebar/parts";
import { SearchPalette } from "./SearchPalette";
import { ThemeButton } from "./ThemeButton";
import { Ripple } from "@/components/ui/ripple";

const SIDEBAR_ID = "sidebar";
const PANEL_ID = "lab-panel";
const PANEL_KEY = "bs_lab_panel";
const DESKTOP = "(min-width: 48rem)";
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

const focusables = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);

const subscribeDesktop = (onChange: () => void) => {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** True from 768px up. The server (and hydration) assume desktop; the client corrects it right after. */
const useIsDesktop = () =>
  useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => true);

interface Props {
  lang: Lang;
  theme: Theme;
  /** From the bs_sidebar cookie; desktop only (phones always start with the drawer closed). */
  collapsed: boolean;
  searchItems: SearchItem[];
  signedOut: boolean;
  /** The learner's Lab passes for the side panel; null when signed out or the API could not say. */
  labPasses?: PanelPass[] | null;
  sidebar: ReactNode;
  children: ReactNode;
}

/**
 * The site frame: a sticky top bar (menu button, logo, search, theme) over the
 * sidebar and the page. The menu button collapses the sidebar column on
 * desktop (remembered in a cookie so the next server render matches) and opens
 * it as a drawer on phones. The drawer closes on the scrim, Escape, a link
 * click, a route change and growing past the breakpoint; Tab stays inside it
 * while open, and focus goes back to the menu button afterwards.
 * The motion lives in globals.css (`.shell-*`).
 */
export function AppShell({ lang, theme, collapsed, searchItems, signedOut, labPasses = null, sidebar, children }: Props) {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  const [open, setOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const drawerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelButtonRef = useRef<HTMLButtonElement>(null);
  const [panelOpen, setPanelOpen] = useState(false); // closed on the server and first paint; restored below

  // Close on navigation (adjusting state during render, not in an effect).
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  // Keep the panel open while moving around the site (this tab only).
  useEffect(() => {
    if (sessionStorage.getItem(PANEL_KEY) === "1") setPanelOpen(true);
  }, []);
  const setPanel = (v: boolean) => {
    setPanelOpen(v);
    sessionStorage.setItem(PANEL_KEY, v ? "1" : "0");
    // Opening by hand moves focus to the close button (the panel is inert until it renders open).
    if (v) requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${PANEL_ID} button`)?.focus()));
  };

  // Ctrl+` toggles the panel; Escape closes it (unless something else, like a dialog, took the key).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.metaKey && !e.altKey && e.key === "`") {
        e.preventDefault();
        setPanel(!panelOpen);
      } else if (e.key === "Escape" && panelOpen && !e.defaultPrevented && !document.activeElement?.closest('[role="dialog"]')) {
        setPanel(false);
        panelButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panelOpen]);

  useEffect(() => {
    if (!open) return;
    const drawer = drawerRef.current;
    if (!drawer) return;
    focusables(drawer)[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return; // e.g. Escape already closed the account menu
      // Another open dialog (the search palette) owns the keyboard while focus is inside it.
      const dialog = document.activeElement?.closest('[role="dialog"]');
      if (dialog && dialog !== drawer) return;
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      // The menu button (the ✕ while open) sits outside the drawer but is part of the trap.
      const items = [...(buttonRef.current ? [buttonRef.current] : []), ...focusables(drawer)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !drawer.contains(active) && active !== buttonRef.current;
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    };
    // Growing past the breakpoint turns the drawer back into the sidebar column.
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

  const toggle = () => {
    if (window.matchMedia(DESKTOP).matches) {
      const next = !isCollapsed;
      setIsCollapsed(next);
      saveSidebarCollapsed(next);
    } else {
      setOpen(!open);
    }
  };

  const label = t(lang, "shell.toggle");
  return (
    <div data-collapsed={isCollapsed ? "true" : "false"} data-drawer={open ? "open" : "closed"}>
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border bg-bg px-3 md:px-4">
        <Ripple
          ref={buttonRef}
          type="button"
          aria-label={label}
          title={label}
          aria-expanded={isDesktop ? !isCollapsed : open}
          aria-controls={SIDEBAR_ID}
          onClick={toggle}
          className="ring-focus press-colors grid size-8 place-items-center rounded-[7px] text-muted hover:bg-surface-2 hover:text-fg"
        >
          <Icon name={open ? "close" : "menu"} className="size-[18px]" />
        </Ripple>
        <Link href="/" transitionTypes={[PAGE_NAV]} className="ring-focus flex items-center gap-2 rounded-md text-[15px] font-bold">
          <LogoMark />
          {t(lang, "brand")}
        </Link>
        <div className="flex flex-1 justify-end md:justify-center">
          <SearchPalette lang={lang} items={searchItems} signedOut={signedOut} />
        </div>
        <Ripple
          ref={panelButtonRef}
          type="button"
          aria-controls={PANEL_ID}
          aria-expanded={panelOpen}
          onClick={() => setPanel(!panelOpen)}
          title="Ctrl+`"
          className="ring-focus press-colors flex h-8 items-center gap-2 rounded-[7px] px-2 text-[13px] text-muted hover:bg-surface-2 hover:text-fg aria-expanded:bg-surface-2 aria-expanded:text-fg"
        >
          <Icon name="terminal" className="size-4" />
          <span className="max-sm:sr-only">{t(lang, "labPanel.open")}</span>
        </Ripple>
        <ThemeButton lang={lang} theme={theme} />
      </header>

      <div className={`shell-grid md:grid ${isCollapsed ? "md:grid-cols-[0_1fr]" : "md:grid-cols-[15rem_1fr]"}`}>
        <div aria-hidden="true" onClick={() => setOpen(false)} className="shell-scrim fixed inset-x-0 top-14 bottom-0 z-30 bg-black/45 md:hidden" />
        <div
          ref={drawerRef}
          id={SIDEBAR_ID}
          role={open ? "dialog" : undefined}
          aria-modal={open ? true : undefined}
          aria-label={open ? t(lang, "sidebar.menu") : undefined}
          // A link to the page already shown changes no route, so close on any link click too.
          onClick={(e) => open && (e.target as Element).closest("a[href]") && setOpen(false)}
          className={
            "shell-side " +
            "max-md:fixed max-md:top-14 max-md:bottom-0 max-md:left-0 max-md:z-30 max-md:w-72 max-md:max-w-[85vw] " +
            "max-md:shadow-[24px_0_48px_-24px_rgb(0_0_0/0.45)] " +
            "md:sticky md:top-14 md:h-[calc(100dvh-3.5rem)] md:min-w-0 md:overflow-hidden"
          }
        >
          {sidebar}
        </div>
        <div className={`min-w-0 md:transition-[padding] md:duration-[450ms] motion-reduce:transition-none ${panelOpen ? "md:pr-[22rem]" : ""}`}>{children}</div>
        <LabPanel
          lang={lang}
          id={PANEL_ID}
          open={panelOpen}
          signedOut={signedOut}
          passes={labPasses}
          onClose={() => {
            setPanel(false);
            panelButtonRef.current?.focus();
          }}
        />
      </div>
    </div>
  );
}

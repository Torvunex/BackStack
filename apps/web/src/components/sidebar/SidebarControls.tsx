"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { PAGE_NAV } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";
import { saveSidebarCollapsed } from "@/lib/prefs";
import { Icon, itemClass } from "./parts";

/**
 * Collapses the desktop sidebar to an icon rail. Flips `data-collapsed` on the
 * sidebar straight away and stores the choice in a cookie, so the next server
 * render already has the right width (no flash on reload).
 */
export function CollapseButton({ lang, collapsed, controls }: { lang: Lang; collapsed: boolean; controls: string }) {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  const ref = useRef<HTMLButtonElement>(null);
  const label = t(lang, isCollapsed ? "sidebar.expand" : "sidebar.collapse");
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={!isCollapsed}
      aria-controls={controls}
      onClick={() => {
        const next = !isCollapsed;
        setIsCollapsed(next);
        ref.current?.closest("[data-collapsed]")?.setAttribute("data-collapsed", String(next));
        saveSidebarCollapsed(next);
      }}
      className="ring-focus grid size-7 place-items-center rounded-[7px] text-muted transition-colors duration-(--dur-fast) hover:bg-surface-2 hover:text-fg max-md:hidden"
    >
      <Icon name="collapse" className="size-4 rail:rotate-180" />
    </button>
  );
}

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/** Top-level nav row; the current section gets a 2px emerald bar on its left edge. */
export function NavLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  const active = isActive(usePathname(), href);
  return (
    <Link
      href={href}
      transitionTypes={[PAGE_NAV]}
      aria-current={active ? "page" : undefined}
      className={
        itemClass +
        (active
          ? " bg-surface-2 font-semibold text-fg before:absolute before:inset-y-2 before:-left-2.5 before:w-0.5 before:rounded-full before:bg-accent"
          : "")
      }
    >
      {icon}
      <span className="rail:sr-only">{children}</span>
    </Link>
  );
}

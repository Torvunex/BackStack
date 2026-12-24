"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LessonMeta, Track } from "@backstack/shared";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { SignOutButton } from "@/components/SignOutButton";
import { PAGE_NAV } from "@/components/ui/Button";
import { numbered } from "@/lib/course";
import { t, type Lang } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";
import type { Progress } from "@/lib/session";
import { Icon, type IconName } from "./parts";
import { Ripple } from "@/components/ui/ripple";

const menuItem =
  "ring-focus flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-muted " +
  "transition-colors duration-(--dur-fast) hover:bg-surface-2 hover:text-fg focus-visible:bg-surface-2 focus-visible:text-fg";

/** All the client needs of a track: never the lessons themselves (their quizzes carry answers). */
export interface TrackLine {
  track: Track;
  done: number;
  total: number;
}

/** Course count, bar and streak: the old sidebar progress block, now at the top of the menu. */
export function MenuProgress({
  lang,
  progress,
  lessons,
  trackLine,
}: {
  lang: Lang;
  progress: Progress | null;
  lessons: LessonMeta[];
  trackLine: TrackLine | null;
}) {
  if (!progress) return null;
  // The welcome is "Start here", not one of the counted lessons (same as the lesson pages).
  const counted = numbered(lessons);
  const slugs = new Set(counted.map((l) => l.slug));
  const done = progress.completed.filter((s) => slugs.has(s)).length;
  const pct = counted.length ? Math.round((done / counted.length) * 100) : 0;
  const trackPct = trackLine && trackLine.total ? Math.round((trackLine.done / trackLine.total) * 100) : 0;
  return (
    <div className="px-2.5 pt-1.5 pb-2 text-xs text-muted">
      {/* Without lessons (content error) there is no course to count. */}
      {counted.length > 0 ? (
        <>
          {t(lang, "sidebar.course", { n: done, total: counted.length })}
          <div aria-hidden="true" className="mt-1.5 h-[3px] rounded-full bg-border">
            <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        </>
      ) : null}
      {trackLine && trackLine.total > 0 ? (
        <div className="mt-2">
          {t(lang, "track.menuLine", { track: t(lang, `track.${trackLine.track}`), n: trackLine.done, total: trackLine.total })}
          <div aria-hidden="true" className="mt-1.5 h-[3px] rounded-full bg-border">
            <div className="h-full rounded-full bg-accent" style={{ width: `${trackPct}%` }} />
          </div>
        </div>
      ) : null}
      <div className="mt-2 flex items-center gap-1">
        <Icon name="flame" className="size-[13px]" />
        {t(lang, "sidebar.streak", { n: progress.streak })}
      </div>
    </div>
  );
}

/** The menu's links in order; Continue only when there is a lesson left. */
export function menuLinks(next: { href: string; title: string } | null): { href: string; key: string; icon: IconName; params?: Record<string, string> }[] {
  return [
    ...(next ? [{ href: next.href, key: "sidebar.continue", icon: "play" as const, params: { title: next.title } }] : []),
    { href: "/profile", key: "account.profile", icon: "profile" },
    { href: "/profile#password", key: "account.password", icon: "lock" },
    { href: "/welcome?redo=1", key: "account.redo", icon: "redo" },
  ];
}

const initial = (name: string, email: string) => (Array.from(name.trim())[0] ?? email[0] ?? "?").toUpperCase();

/**
 * Avatar button that opens the account menu: progress, Continue, Profile,
 * Change password, Redo the interview and Sign out. Arrow keys / Home / End move between items; Escape,
 * Tab and a click outside close it and hand focus back to the button.
 */
export function AccountMenu({
  lang,
  user,
  progress,
  lessons,
  next,
  trackLine,
}: {
  lang: Lang;
  user: { displayName: string; email: string };
  progress: Progress | null;
  lessons: LessonMeta[];
  /** Where Continue goes, worked out on the server. */
  next: { href: string; title: string } | null;
  trackLine: TrackLine | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef<"first" | "last">("first");
  const menuId = useId();

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const list = items();
    (focusOnOpen.current === "last" ? list.at(-1) : list[0])?.focus();

    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
      // Hand focus back unless the click itself put it somewhere useful.
      const active = document.activeElement;
      if (!active || active === document.body || menuRef.current?.contains(active)) buttonRef.current?.focus();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  const openWith = (where: "first" | "last") => {
    focusOnOpen.current = where;
    setOpen(true);
  };

  const onButtonKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openWith(e.key === "ArrowUp" ? "last" : "first");
    }
  };

  const onMenuKeyDown = (e: KeyboardEvent) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      e.preventDefault();
      list[(to + list.length) % list.length]?.focus();
    };
    if (e.key === "ArrowDown") move(i + 1);
    else if (e.key === "ArrowUp") move(i - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(list.length - 1);
    else if (e.key === "Escape") {
      // Handled here, so an enclosing drawer stays open.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      e.preventDefault();
      close();
    }
  };


  return (
    <div className="relative mt-1.5 border-t border-border pt-1.5">
      <Ripple
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${t(lang, "account.menu")}: ${user.displayName}`}
        onClick={() => (open ? close() : openWith("first"))}
        onKeyDown={onButtonKeyDown}
        className="ring-focus flex w-full items-center gap-2.5 rounded-[10px] p-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-2"
      >
        <span
          aria-hidden="true"
          className="grid size-7 flex-none place-items-center rounded-full bg-fg text-xs font-bold text-bg"
        >
          {initial(user.displayName, user.email)}
        </span>
        <span className="min-w-0 text-[13px] leading-[1.3]" aria-hidden="true">
          <span className="block truncate">{user.displayName}</span>
          <span className="block truncate text-[11.5px] text-subtle">{user.email}</span>
        </span>
      </Ripple>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={t(lang, "account.menu")}
          onKeyDown={onMenuKeyDown}
          className="fade-up absolute bottom-full left-0 z-50 mb-2 w-[236px] rounded-xl border border-border bg-bg p-1.5 shadow-md"
        >
          <MenuProgress lang={lang} progress={progress} lessons={lessons} trackLine={trackLine} />
          {menuLinks(next).map((l) => (
            <Link key={l.href} href={l.href} role="menuitem" tabIndex={-1} transitionTypes={[PAGE_NAV]} onClick={() => close(false)} className={menuItem}>
              <Icon name={l.icon} />
              <span className="truncate">{t(lang, l.key, l.params)}</span>
            </Link>
          ))}
          <div className="mt-1 border-t border-border pt-1">
            <SignOutButton lang={lang} role="menuitem" tabIndex={-1} className={menuItem}>
              <Icon name="signOut" />
              {t(lang, "nav.signOut")}
            </SignOutButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

"use client";
import Link from "next/link";
import type { LessonMeta, Track } from "@backstack/shared";
import { DropdownMenu } from "@animate-ui/react/primitives/radix-ui/dropdown-menu";
import { useSignOut } from "@/components/SignOutButton";
import { PAGE_NAV } from "@/components/ui/Button";
import { numbered } from "@/lib/course";
import { t, type Lang } from "@/lib/i18n";
import type { Progress } from "@/lib/session";
import { Icon, type IconName } from "./parts";
import { Ripple } from "@/components/ui/ripple";

const menuItem =
  "flex w-full cursor-default items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-muted outline-none select-none " +
  "transition-colors duration-(--dur-fast) data-highlighted:bg-surface-2 data-highlighted:text-fg";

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
 * Avatar button that opens the account menu (Animate UI's Radix dropdown): progress, Continue,
 * Profile, Change password, Redo the interview and Sign out. It springs open above the button;
 * arrow keys, Home / End and typing a letter move between items; Escape, Tab and a click outside
 * close it and hand focus back to the button.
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
  const signOut = useSignOut();

  return (
    <div className="relative mt-1.5 border-t border-border pt-1.5">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Ripple
            type="button"
            aria-label={`${t(lang, "account.menu")}: ${user.displayName}`}
            className="ring-focus flex w-full items-center gap-2.5 rounded-[10px] p-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-2 data-[state=open]:bg-surface-2"
          >
            <span aria-hidden="true" className="grid size-7 flex-none place-items-center rounded-full bg-fg text-xs font-bold text-bg">
              {initial(user.displayName, user.email)}
            </span>
            <span className="min-w-0 text-[13px] leading-[1.3]" aria-hidden="true">
              <span className="block truncate">{user.displayName}</span>
              <span className="block truncate text-[11.5px] text-subtle">{user.email}</span>
            </span>
          </Ripple>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="top"
            align="start"
            sideOffset={8}
            aria-label={t(lang, "account.menu")}
            className="z-50 w-[236px] origin-(--radix-dropdown-menu-content-transform-origin) rounded-xl border border-border bg-bg p-1.5 shadow-md outline-none"
          >
            <MenuProgress lang={lang} progress={progress} lessons={lessons} trackLine={trackLine} />
            {menuLinks(next).map((l) => (
              <DropdownMenu.Item key={l.href} asChild className={menuItem}>
                <Link href={l.href} transitionTypes={[PAGE_NAV]}>
                  <Icon name={l.icon} />
                  <span className="truncate">{t(lang, l.key, l.params)}</span>
                </Link>
              </DropdownMenu.Item>
            ))}
            <DropdownMenu.Separator className="-mx-1.5 my-1 h-px bg-border" />
            <DropdownMenu.Item className={menuItem} onSelect={signOut}>
              <Icon name="signOut" />
              {t(lang, "nav.signOut")}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

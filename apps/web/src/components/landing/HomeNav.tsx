// The thin bar at the top of the home page: wordmark, a few links, the theme button and
// sign in (or your account). Other pages use the sidebar layout instead.
import Link from "next/link";
import type { Session } from "@/lib/access";
import type { Lang, Theme } from "@/lib/i18n";
import { ThemeButton } from "@/components/shell/ThemeButton";
import { HomeMenu } from "./HomeMenu";

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 font-semibold tracking-[-0.02em] text-fg">
      <LogoMark className="w-4 gap-0.5 [&>i]:h-1 [&>i]:rounded-[1px]" />
      <span className={compact ? "max-[319px]:sr-only" : undefined}>BackStack</span>
    </span>
  );
}

/** Three stacked bars, the last one in the brand colour. Size it with className. */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`grid ${className}`}>
      <i className="block w-full bg-fg" />
      <i className="block w-3/4 bg-fg opacity-70" />
      <i className="block w-1/2 bg-accent" />
    </span>
  );
}

export function HomeNav({ lang, theme, session }: { lang: Lang; theme: Theme; session: Session }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/80 backdrop-blur-md">
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 min-[360px]:gap-3 min-[360px]:px-4 sm:gap-7 sm:px-5">
        <HomeMenu />
        <Link href="/" className="ring-focus rounded" aria-label="BackStack home">
          <Wordmark compact />
        </Link>
        <ul className="hidden items-center gap-5 text-sm text-muted sm:flex">
          <li><Link href="/learn" className="ring-focus rounded hover:text-fg">Learn</Link></li>
          <li><Link href="/lab" className="ring-focus rounded hover:text-fg">Lab</Link></li>
          <li className="flex items-center gap-1.5">
            Review <span className="rounded-full border border-border px-1.5 text-[11px] text-subtle">Soon</span>
          </li>
        </ul>
        <div className="ml-auto flex items-center gap-2 min-[360px]:gap-2.5">
          <ThemeButton lang={lang} theme={theme} />
          {session.status === "signedOut" ? (
            <Link href="/login?next=/" className="ring-focus whitespace-nowrap rounded-full border border-border px-3 py-1.5 text-sm hover:bg-surface-2 min-[360px]:px-3.5">
              Sign in
            </Link>
          ) : session.status === "signedIn" ? (
            <Link
              href="/profile"
              aria-label="Your account"
              className="ring-focus grid size-8 place-items-center rounded-full bg-surface-2 text-sm font-medium text-fg"
            >
              {session.user.displayName.slice(0, 1).toUpperCase()}
            </Link>
          ) : null}
        </div>
      </nav>
    </header>
  );
}

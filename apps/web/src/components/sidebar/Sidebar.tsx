import Link from "next/link";
import type { LessonMeta } from "@backstack/shared";
import { Button, PAGE_NAV } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import type { Session } from "@/lib/access";
import { nextUp } from "@/lib/course";
import { t, type Lang, type Theme } from "@/lib/i18n";
import type { Progress } from "@/lib/session";
import { AccountMenu } from "./AccountMenu";
import { LanguageSwitch } from "./LanguageSwitch";
import { Icon, LogoMark, itemClass } from "./parts";
import { CollapseButton, NavLink } from "./SidebarControls";
import { ThemeSwitch } from "./ThemeSwitch";

export const SIDEBAR_ID = "sidebar";

interface Props {
  lang: Lang;
  theme: Theme;
  session: Session;
  progress: Progress | null;
  lessons: LessonMeta[];
  /** From the bs_sidebar cookie; desktop only (phones always get the full drawer). */
  collapsed: boolean;
}

const groupLabel = "px-2.5 pt-3.5 pb-1.5 text-[10.5px] uppercase tracking-[0.07em] text-subtle rail:hidden";

export function Sidebar({ lang, theme, session, progress, lessons, collapsed }: Props) {
  return (
    <aside
      id={SIDEBAR_ID}
      data-collapsed={collapsed ? "true" : "false"}
      className="flex h-full w-64 flex-col gap-0.5 border-r border-border bg-surface px-2.5 py-3 md:w-60 rail:w-[60px] motion-safe:transition-[width] motion-safe:duration-(--dur) motion-safe:ease-(--ease-out)"
    >
      <div className="flex items-center justify-between px-1.5 pt-1 pb-3 rail:flex-col rail:gap-2 rail:px-0 rail:pb-2">
        <Link href="/" transitionTypes={[PAGE_NAV]} className="ring-focus flex items-center gap-2 rounded-md text-[15px] font-bold">
          <LogoMark />
          <span className="rail:sr-only">{t(lang, "brand")}</span>
        </Link>
        <CollapseButton lang={lang} collapsed={collapsed} controls={SIDEBAR_ID} />
      </div>

      <nav aria-label={t(lang, "nav.main")} className="flex flex-col gap-0.5">
        <NavLink href="/" icon={<Icon name="home" />}>{t(lang, "nav.home")}</NavLink>
        <NavLink href="/learn" icon={<Icon name="learn" />}>{t(lang, "nav.learn")}</NavLink>
        {/* Not built yet: a placeholder link (no href) so it is announced but cannot be followed. */}
        <a role="link" aria-disabled="true" className={`${itemClass} cursor-default opacity-70 hover:bg-transparent hover:text-muted`}>
          <Icon name="lab" />
          <span className="rail:sr-only">{t(lang, "nav.lab")}</span>
          <span className="ml-auto rail:hidden">
            <Tag tone="done">{t(lang, "nav.soon")}</Tag>
          </span>
        </a>
      </nav>

      {session.status === "signedIn" ? (
        <ProgressBlock lang={lang} xp={session.user.xp} progress={progress} lessons={lessons} />
      ) : session.status === "signedOut" ? (
        <SignUpBlock lang={lang} />
      ) : null}

      <div className="flex-1" />

      <ThemeSwitch lang={lang} theme={theme} />
      {/* Signed in, language lives in the account menu; everyone else gets it here. */}
      {session.status === "signedIn" ? <AccountMenu lang={lang} user={session.user} /> : <LanguageSwitch lang={lang} />}
    </aside>
  );
}

function ProgressBlock({ lang, xp, progress, lessons }: { lang: Lang; xp: number; progress: Progress | null; lessons: LessonMeta[] }) {
  const slugs = new Set(lessons.map((l) => l.slug));
  const done = progress ? progress.completed.filter((s) => slugs.has(s)).length : 0;
  const next = progress ? nextUp(lessons, progress.completed, progress.skipped) : null;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  return (
    <div>
      <div className={groupLabel}>{t(lang, "sidebar.progress")}</div>
      <div className="px-2.5 pt-1 pb-2 text-xs text-muted rail:hidden">
        {/* Without progress (API hiccup) or lessons (content error) only XP is certain. */}
        {progress && lessons.length > 0 ? (
          <>
            {t(lang, "sidebar.course", { n: done, total: lessons.length })}
            <div aria-hidden="true" className="mt-1.5 h-[3px] rounded-full bg-border">
              <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
            </div>
          </>
        ) : null}
        <div className="mt-2 flex gap-3">
          <span className="flex items-center gap-1">
            <Icon name="bolt" className="size-[13px]" />
            {t(lang, "sidebar.xp", { n: xp })}
          </span>
          {progress ? (
            <span className="flex items-center gap-1">
              <Icon name="flame" className="size-[13px]" />
              {t(lang, "sidebar.streak", { n: progress.streak })}
            </span>
          ) : null}
        </div>
      </div>
      {next ? (
        <Link href={`/learn/${next.slug}`} transitionTypes={[PAGE_NAV]} className={`${itemClass} mt-1`}>
          <Icon name="play" />
          <span className="truncate rail:sr-only">
            {t(lang, "sidebar.continue", { title: (lang === "bn" && next.title.bn) || next.title.en })}
          </span>
        </Link>
      ) : null}
    </div>
  );
}

function SignUpBlock({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className={groupLabel}>{t(lang, "sidebar.freeAccount")}</div>
      <p className="px-2.5 pt-1 pb-2 text-xs text-muted rail:hidden">{t(lang, "sidebar.freeAccountBody")}</p>
      <Button
        variant="primary"
        size="sm"
        href="/register"
        className="my-1 h-9 rail:mx-auto rail:size-9 rail:px-0"
      >
        <Icon name="plus" />
        <span className="rail:sr-only">{t(lang, "sidebar.signUp")}</span>
      </Button>
      <Button variant="quiet" size="sm" href="/login" className="h-9 rail:mx-auto rail:size-9 rail:px-0">
        <Icon name="signIn" />
        <span className="rail:sr-only">{t(lang, "nav.signIn")}</span>
      </Button>
    </div>
  );
}

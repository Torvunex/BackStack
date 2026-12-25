import type { LessonMeta, Track, TrackLessonMeta } from "@backstack/shared";
import { Tag } from "@/components/ui/Tag";
import type { Session } from "@/lib/access";
import { CommunityLink } from "@/components/community/CommunityLink";
import { t, type Lang } from "@/lib/i18n";
import type { Progress } from "@/lib/session";
import { continueTarget, trackLessonCount } from "@/lib/trackCourse";
import { AccountMenu, type TrackLine } from "./AccountMenu";
import { Icon, itemClass, stagger, type IconName } from "./parts";
import { AuthButtons, NavLink } from "./SidebarControls";

interface Props {
  lang: Lang;
  session: Session;
  /** Shown in the account menu, not the sidebar body. */
  progress: Progress | null;
  lessons: LessonMeta[];
  track: Track | null;
  trackLessons: TrackLessonMeta[];
  community: string | null;
}

/** The headline links plus the account corner. The logo and the theme button live in the top bar (AppShell). */
export function Sidebar({ lang, session, progress, lessons, track, trackLessons, community }: Props) {
  // Worked out here, on the server: the client menu must not receive the track lessons (quiz answers).
  const next = continueTarget({ lessons, trackLessons, track, progress });
  const trackLine: TrackLine | null = track
    ? { track, done: trackLessonCount(progress, trackLessons), total: trackLessons.length }
    : null;
  return (
    <aside className="flex h-full w-full flex-col gap-0.5 overflow-y-auto border-r border-border bg-surface px-2.5 py-3 md:w-60">
      <nav aria-label={t(lang, "nav.main")} className="flex flex-col gap-0.5">
        <NavLink href="/" index={0} icon={<Icon name="home" />}>{t(lang, "nav.home")}</NavLink>
        <NavLink href="/learn" index={1} icon={<Icon name="learn" />}>{t(lang, "nav.basics")}</NavLink>
        <NavLink href="/learn#track" index={2} icon={<Icon name="play" />}>{t(lang, "nav.track")}</NavLink>
        <NavLink href="/#intro" index={3} icon={<Icon name="intro" />}>{t(lang, "nav.intro")}</NavLink>
        <SoonLink index={4} icon="guides" label={t(lang, "nav.guides")} soon={t(lang, "nav.soon")} />
        <NavLink href="/lab" index={5} icon={<Icon name="lab" />}>{t(lang, "nav.lab")}</NavLink>
      </nav>

      <div className="flex-1" />

      <CommunityLink lang={lang} url={community} variant="sidebar" />

      {session.status === "signedIn" ? (
        <AccountMenu lang={lang} user={session.user} progress={progress} lessons={lessons} next={next} trackLine={trackLine} />
      ) : (
        // Unknown = a sign-in cookie, but the API didn't answer (e.g. waking up): offer the buttons anyway, and say why.
        <div className="flex flex-col gap-0.5">
          {session.status === "unknown" ? (
            <p role="status" className="px-2.5 pb-1 text-xs text-subtle">
              {t(lang, "sidebar.unreachable")}
            </p>
          ) : null}
          <AuthButtons lang={lang} />
        </div>
      )}
    </aside>
  );
}

/** Not built yet: a placeholder link (no href) so it is announced but cannot be followed. */
function SoonLink({ index, icon, label, soon }: { index: number; icon: IconName; label: string; soon: string }) {
  return (
    <a
      role="link"
      aria-disabled="true"
      style={stagger(index)}
      className={`${itemClass} shell-link cursor-default opacity-70 hover:bg-transparent hover:text-muted`}
    >
      <Icon name={icon} />
      <span>{label}</span>
      <span className="ml-auto">
        <Tag tone="done">{soon}</Tag>
      </span>
    </a>
  );
}

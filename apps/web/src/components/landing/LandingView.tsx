import Link from "next/link";
import type { LessonMeta } from "@backstack/shared";
import { Button, PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { LessonRow, type RowState } from "@/components/course/LessonRow";
import { VideoPlayer } from "@/components/VideoPlayer";
import { isFree, lessonLink, type Session } from "@/lib/access";
import { courseMinutes, nextUp, roundedMinutes } from "@/lib/course";
import { CURIOUS, heroAction } from "@/lib/landing";
import { t, type Lang } from "@/lib/i18n";
import type { Progress } from "@/lib/session";
import { Reveal } from "./Reveal";
import { TypingCode } from "./TypingCode";

interface Props {
  lang: Lang;
  session: Session;
  progress: Progress | null;
  lessons: LessonMeta[];
  /** The Lab walkthrough film; until it exists the area shows a placeholder. */
  videoId?: string;
}

const TOPICS = [1, 2, 3, 4] as const;
const FEATURES = [1, 2, 3] as const;

const section = "scroll-mt-16 border-t border-border py-20 md:py-24";
const kicker = "text-xs font-semibold uppercase tracking-[0.1em] text-accent-text";
const heading = "mt-2.5 text-[28px] font-bold leading-tight tracking-[-0.025em] text-fg md:text-[34px]";
const lead = "mt-3 max-w-[38em] text-base text-muted";

function heroNote(lang: Lang, session: Session, progress: Progress | null, lessons: LessonMeta[]): string | null {
  if (session.status === "signedOut") return t(lang, "home.noteOut");
  if (session.status !== "signedIn") return null;
  const name = session.user.displayName;
  if (!progress) return t(lang, "home.noteInShort", { name });
  const slugs = new Set(lessons.map((l) => l.slug));
  const done = progress.completed.filter((s) => slugs.has(s)).length;
  return t(lang, "home.noteIn", { name, done, total: lessons.length });
}

export function LandingView({ lang, session, progress, lessons, videoId }: Props) {
  const signedOut = session.status === "signedOut";
  const action = heroAction(session, progress, lessons);
  const note = heroNote(lang, session, progress, lessons);

  // Row states exactly as /learn computes them.
  const done = new Set(progress?.completed ?? []);
  const skipped = new Set(progress?.skipped ?? []);
  const next = progress ? nextUp(lessons, progress.completed, progress.skipped) : null;
  const stateOf = (slug: string): RowState =>
    !progress ? "todo" : done.has(slug) ? "done" : skipped.has(slug) ? "skipped" : next?.slug === slug ? "next" : "todo";

  return (
    <>
      {/* Hero */}
      <div className="relative grid min-h-[calc(100svh-8.5rem)] content-center gap-12 pb-20 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">
            <i className="size-1.5 rounded-full bg-accent" />
            {t(lang, "home.trust", { n: lessons.length, min: roundedMinutes(courseMinutes(lessons)) })}
          </span>
          <h1 className="mt-[18px] text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-[1.04] tracking-[-0.035em] text-fg">
            {t(lang, "home.title")}
          </h1>
          <p className="mt-3.5 max-w-[30em] text-[17px] text-muted">{t(lang, "home.subtitle")}</p>
          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Button variant="primary" href={action.href}>
              {t(lang, action.key, action.params)}
            </Button>
            <Button variant="secondary" href="#intro" transitionTypes={[]}>
              {t(lang, "home.how")}
            </Button>
          </div>
          {note ? <p className="mt-5 text-[12.5px] text-subtle">{note}</p> : null}
        </div>
        <TypingCode lang={lang} />
        <a href="#intro" className="ring-focus absolute bottom-6 left-0 flex items-center gap-2.5 rounded text-[12.5px] text-subtle hover:text-fg">
          <Icon name="arrow" className="size-4 rotate-90" />
          {t(lang, "home.scroll")}
        </a>
      </div>

      {/* Introduction */}
      <section id="intro" className={section}>
        <p className={kicker}>{t(lang, "home.introKicker")}</p>
        <h2 className={heading}>{t(lang, "home.introTitle")}</h2>
        <p className={lead}>{t(lang, "home.introLead")}</p>
        <ol className="mt-11 grid gap-x-14 gap-y-9 md:grid-cols-2">
          {TOPICS.map((n) => (
            <li key={n}>
              <Reveal>
                <h3 className="flex items-baseline gap-2.5 text-[17px] font-semibold tracking-[-0.01em] text-fg">
                  <small className="text-xs font-medium text-subtle tabular-nums">{String(n).padStart(2, "0")}</small>
                  {t(lang, `home.topic${n}Title`)}
                </h3>
                <p className="mt-1.5 text-[14.5px] text-muted">{t(lang, `home.topic${n}Body`)}</p>
              </Reveal>
            </li>
          ))}
        </ol>

        <h3 className="mt-16 text-[19px] font-semibold tracking-[-0.01em] text-fg">{t(lang, "home.curiousTitle")}</h3>
        <p className="mt-1 text-base text-muted">{t(lang, "home.curiousLead")}</p>
        <Reveal>
          <ul className="mt-5 flex flex-wrap gap-2">
            {CURIOUS.map((c) => (
              <li key={c.text}>
                <Link
                  href={lessonLink(c.slug, signedOut)}
                  transitionTypes={[PAGE_NAV]}
                  className="group ring-focus inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-[13px] text-muted transition-colors duration-(--dur-fast) hover:border-accent hover:text-fg"
                >
                  {c.text}
                  <small className="text-[11px] text-subtle transition-colors duration-(--dur-fast) group-hover:text-accent-text">{c.tag}</small>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      {/* Top facilities: the Lab */}
      <section id="lab" className={section}>
        <p className={kicker}>{t(lang, "home.labKicker")}</p>
        <h2 className={heading}>{t(lang, "home.labTitle")}</h2>
        <p className={lead}>{t(lang, "home.labLead")}</p>
        <Reveal className="mt-11">
          {videoId ? (
            <VideoPlayer lang={lang} title={t(lang, "home.labTitle")} videoId={videoId} />
          ) : (
            <div
              className="relative grid aspect-video place-items-center overflow-hidden rounded-2xl border border-border bg-surface"
              style={{
                backgroundImage:
                  "radial-gradient(1200px 400px at 20% 0%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 60%)",
              }}
            >
              <span aria-hidden="true" className="grid size-[74px] place-items-center rounded-full bg-fg text-bg">
                <Icon name="play" className="ml-1 size-6 fill-current" />
              </span>
              <span className="absolute bottom-4 left-5 text-[12.5px] text-muted">{t(lang, "home.labVideo")}</span>
            </div>
          )}
        </Reveal>
        <ul className="mt-9 grid gap-7 md:grid-cols-3">
          {FEATURES.map((n) => (
            <li key={n}>
              <Reveal>
                <h3 className="text-[15px] font-semibold text-fg">{t(lang, `home.feat${n}Title`)}</h3>
                <p className="mt-1 text-sm text-muted">{t(lang, `home.feat${n}Body`)}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* All lessons */}
      <section id="lessons" className={section}>
        <p className={kicker}>{t(lang, "home.lessonsKicker")}</p>
        <h2 className={heading}>{t(lang, "home.lessonsTitle")}</h2>
        <p className={lead}>{t(lang, "home.lessonsLead", { n: lessons.length })}</p>
        <Reveal>
          <ol className="mt-8 border-t border-border">
            {lessons.map((l, i) => (
              <LessonRow
                key={l.slug}
                lang={lang}
                lesson={l}
                index={i}
                state={stateOf(l.slug)}
                href={lessonLink(l.slug, signedOut)}
                free={signedOut && isFree(l.slug)}
              />
            ))}
          </ol>
        </Reveal>
      </section>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-border pt-10 text-[13px] text-subtle">
        <span>© {t(lang, "brand")}</span>
        <span>{t(lang, "home.footer")}</span>
      </footer>
    </>
  );
}

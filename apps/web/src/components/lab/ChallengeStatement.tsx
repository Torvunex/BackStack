import { Fragment } from "react";
import Link from "next/link";
import type { Challenge } from "@backstack/challenges";
import { TRACKS, type Track } from "@backstack/shared";
import { Tag } from "@/components/ui/Tag";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { CopyCodeButton } from "@/components/lesson/CopyCodeButton";
import { challengeNeighbours, challengeNumber } from "@/lib/labProgress";
import { t, type Lang } from "@/lib/i18n";
import { LiveTerminal } from "./LiveTerminal";
import { Hints } from "./Hints";
import type { LiveRun } from "./liveRun";
import { formatDate, stepLine } from "./steps";

type TrackChoice = Track | null;

const heading = "mt-8 text-lg font-semibold tracking-tight";
/** A code box with its language (or "Config") above and a Copy button, like the lesson code blocks. */
function Code({ label, children }: { label: string; children: string }) {
  return (
    <figure className="mt-3 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
      <figcaption className="flex items-center justify-between gap-3 border-b border-border px-3 py-1.5 text-xs text-subtle">
        <span>{label}</span>
        <CopyCodeButton text={children} />
      </figcaption>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-fg" tabIndex={0}>
        <code>{children}</code>
      </pre>
    </figure>
  );
}

const LANG_LABEL = { node: "JavaScript", python: "Python", go: "Go" } as const;

/** The Lab database box, for the challenges that save data. */
function DatabaseBox({ lang, setupSql }: { lang: Lang; setupSql: string }) {
  return (
    <section className="mt-8 rounded-xl border border-border-strong bg-surface p-5">
      <h2 className="text-lg font-semibold tracking-tight">{t(lang, "lab.dbTitle")}</h2>
      <p className="mt-2 text-sm text-muted">{t(lang, "lab.dbHow")}</p>
      <p className="mt-3 text-sm text-muted">{t(lang, "lab.dbEnv")}</p>
      <Code label=".env">{"LAB_DATABASE_URL=postgres://user:password@host/dbname"}</Code>
      <p role="note" className="mt-3 rounded-lg border border-err/40 px-3 py-2 text-sm text-err">
        {t(lang, "lab.dbWarn")}
      </p>
      <p className="mt-3 text-sm text-muted">{t(lang, "lab.dbSql")}</p>
      <Code label="SQL">{setupSql}</Code>
    </section>
  );
}

/** One starter per language: the learner's track first and the others folded away; with no track all are open. */
function Starter({ lang, starter, track }: { lang: Lang; starter: Record<Track, string>; track: TrackChoice }) {
  const first = track ?? TRACKS[0];
  const rest = TRACKS.filter((k) => k !== first);
  const name = (k: Track) => t(lang, `track.${k}`);
  return (
    <>
      <h3 className="mt-3 text-sm font-medium text-fg">{name(first)}</h3>
      <Code label={LANG_LABEL[first]}>{starter[first]}</Code>
      {rest.map((k) =>
        track ? (
          <details key={k} className="mt-3">
            <summary className="ring-focus cursor-pointer text-sm text-muted hover:text-fg">{t(lang, "lab.otherLang", { lang: name(k) })}</summary>
            <Code label={LANG_LABEL[k]}>{starter[k]}</Code>
          </details>
        ) : (
          <Fragment key={k}>
            <h3 className="mt-5 text-sm font-medium text-fg">{name(k)}</h3>
            <Code label={LANG_LABEL[k]}>{starter[k]}</Code>
          </Fragment>
        ),
      )}
    </>
  );
}

/** The end of a challenge: the pass date once passed, and the challenges either side. */
function LabFinish({ lang, slug, passedAt }: { lang: Lang; slug: string; passedAt: string | null }) {
  const { prev, next } = challengeNeighbours(slug);
  const link = (c: { slug: string; title: string }, label: string, dir: "prev" | "next") => (
    <Link
      href={`/lab/${c.slug}`}
      transitionTypes={[PAGE_NAV]}
      className={`group ring-focus flex min-w-0 items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-surface-2 ${dir === "next" ? "ml-auto text-right" : ""}`}
    >
      {dir === "prev" ? <Icon name="arrow" className="size-4 flex-none rotate-180 text-fg" /> : null}
      <span className="min-w-0">
        <span className="block text-xs text-muted">{label}</span>
        <span className="block truncate text-[15px] font-semibold text-fg">
          <span className="font-mono text-xs font-normal text-subtle">{challengeNumber(c.slug)}</span> {c.title}
        </span>
      </span>
      {dir === "next" ? <Icon name="arrow" className="size-4 flex-none text-fg transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" /> : null}
    </Link>
  );
  return (
    <div className="mt-10 rounded-xl border border-border bg-surface p-2">
      {passedAt ? (
        <p role="status" className="m-2 flex items-center gap-2 rounded-lg bg-accent px-3.5 py-2.5 text-sm font-medium text-on-accent">
          <Icon name="check" className="size-4 flex-none" />
          {t(lang, "lab.passedOn", { date: formatDate(passedAt) })}
        </p>
      ) : null}
      <nav aria-label={t(lang, "lab.challengesTitle")} className="flex flex-wrap items-center gap-2">
        {prev ? link(prev, t(lang, "lab.prev"), "prev") : null}
        {next ? link(next, t(lang, "lab.next"), "next") : null}
      </nav>
    </div>
  );
}

/** One challenge: what to build, what is checked, help, and the command that checks it. */
export function ChallengeStatement({
  lang,
  challenge: c,
  track,
  passedAt,
  deviceName,
  initialRun,
  initialNow,
}: {
  lang: Lang;
  challenge: Challenge;
  track: TrackChoice;
  /** ISO date of the learner's first pass, or null. */
  passedAt: string | null;
  /** The first linked computer's name, or null when none is linked. */
  deviceName: string | null;
  /** The learner's latest run of this challenge, or null. */
  initialRun: LiveRun | null;
  /** The API's clock when the run was read (ms). */
  initialNow: number;
}) {
  return (
    <article className="mx-auto max-w-[68ch]">
      <header className="mt-5">
        <h1 className="text-3xl font-bold tracking-tight">{c.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted">
          <Tag tone="done">{t(lang, `lab.help.${c.help}`)}</Tag>
          {passedAt ? <Tag tone="free">{t(lang, "lab.passed")}</Tag> : null}
          <span>
            {t(lang, "lab.afterLesson")}{" "}
            <Link href={`/learn/track/${c.lesson.slug}`} transitionTypes={[PAGE_NAV]} className="ring-focus underline underline-offset-4 hover:text-fg">
              {c.lesson.title}
            </Link>
          </span>
        </p>
      </header>
      <p className="mt-5 text-[15px] leading-relaxed text-muted">{c.summary}</p>

      {c.needsDatabase && c.setupSql ? <DatabaseBox lang={lang} setupSql={c.setupSql} /> : null}

      <h2 className={heading}>{t(lang, "lab.checkedTitle")}</h2>
      <ol className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface text-sm">
        {c.steps.map((step, i) => (
          <li key={i} data-checked={passedAt ? "true" : undefined} className="flex items-start gap-3 px-3.5 py-2.5">
            <span
              aria-hidden="true"
              className={`mt-px flex size-5 flex-none items-center justify-center rounded-full border font-mono text-[11px] tabular-nums ${
                passedAt ? "border-accent bg-accent text-on-accent" : "border-border-strong text-subtle"
              }`}
            >
              {passedAt ? <Icon name="check" className="size-3" /> : i + 1}
            </span>
            <code className="min-w-0 break-words font-mono text-[13px] leading-relaxed text-fg">{stepLine(lang, step)}</code>
          </li>
        ))}
      </ol>

      {c.starter ? (
        <>
          <h2 className={heading}>{t(lang, "lab.starterTitle")}</h2>
          <Starter lang={lang} starter={c.starter} track={track} />
        </>
      ) : null}
      {c.hints ? (
        <>
          <h2 className={heading}>{t(lang, "lab.hintsTitle")}</h2>
          <Hints lang={lang} hints={c.hints} />
        </>
      ) : null}

      <h2 className={heading}>{t(lang, "lab.commandTitle")}</h2>
      <p className="mt-1.5 text-sm text-muted">{t(lang, "lab.commandLead")}</p>
      <div className="mt-3">
        <LiveTerminal
          lang={lang}
          slug={c.slug}
          stepNames={c.steps.map((step) => step.name)}
          command={`npx backstack-lab check ${c.slug}`}
          deviceName={deviceName}
          initialRun={initialRun}
          serverNow={initialNow}
        />
      </div>
      <LabFinish lang={lang} slug={c.slug} passedAt={passedAt} />
    </article>
  );
}

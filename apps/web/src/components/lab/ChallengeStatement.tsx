import Link from "next/link";
import type { Challenge } from "@backstack/challenges";
import { Tag } from "@/components/ui/Tag";
import { PAGE_NAV } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";
import { LiveTerminal } from "./LiveTerminal";
import { Hints } from "./Hints";
import type { LiveRun } from "./liveRun";
import { formatDate, stepLine } from "./steps";

type TrackChoice = "node" | "python" | null;

const heading = "mt-8 text-lg font-semibold tracking-tight";
const codeBox = "mt-3 overflow-x-auto rounded-lg border border-border bg-surface p-3.5 font-mono text-[13px] leading-relaxed text-fg";

function Code({ children }: { children: string }) {
  return (
    <pre className={codeBox} tabIndex={0}>
      <code>{children}</code>
    </pre>
  );
}

/** The Lab database box, for the challenges that save data. */
function DatabaseBox({ lang, setupSql }: { lang: Lang; setupSql: string }) {
  return (
    <section className="mt-8 rounded-xl border border-border-strong bg-surface p-5">
      <h2 className="text-lg font-semibold tracking-tight">{t(lang, "lab.dbTitle")}</h2>
      <p className="mt-2 text-sm text-muted">{t(lang, "lab.dbHow")}</p>
      <p className="mt-3 text-sm text-muted">{t(lang, "lab.dbEnv")}</p>
      <Code>{"LAB_DATABASE_URL=postgres://user:password@host/dbname"}</Code>
      <p role="note" className="mt-3 rounded-lg border border-red-600/40 px-3 py-2 text-sm text-red-700 dark:border-red-400/40 dark:text-red-300">
        {t(lang, "lab.dbWarn")}
      </p>
      <p className="mt-3 text-sm text-muted">{t(lang, "lab.dbSql")}</p>
      <Code>{setupSql}</Code>
    </section>
  );
}

/** Node and Python starters: the learner's track first; with no track both are open, Node first. */
function Starter({ lang, starter, track }: { lang: Lang; starter: { node: string; python: string }; track: TrackChoice }) {
  const first = track ?? "node";
  const second = first === "node" ? "python" : "node";
  const name = (k: "node" | "python") => t(lang, `track.${k}`);
  return (
    <>
      <h3 className="mt-3 text-sm font-medium text-fg">{name(first)}</h3>
      <Code>{starter[first]}</Code>
      {track ? (
        <details className="mt-3">
          <summary className="ring-focus cursor-pointer text-sm text-muted hover:text-fg">{t(lang, "lab.otherLang", { lang: name(second) })}</summary>
          <Code>{starter[second]}</Code>
        </details>
      ) : (
        <>
          <h3 className="mt-5 text-sm font-medium text-fg">{name(second)}</h3>
          <Code>{starter[second]}</Code>
        </>
      )}
    </>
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
      <ul className="mt-3 flex flex-col gap-1.5 text-sm">
        {c.steps.map((step, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden="true" className="text-subtle">
              {i + 1}.
            </span>
            <code className="min-w-0 break-words rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[13px] text-fg">{stepLine(lang, step)}</code>
          </li>
        ))}
      </ul>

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
      {passedAt ? (
        <p role="status" className="mt-4 rounded-lg border border-accent px-4 py-3 text-sm text-accent-text">
          {t(lang, "lab.passedOn", { date: formatDate(passedAt) })}
        </p>
      ) : null}
    </article>
  );
}

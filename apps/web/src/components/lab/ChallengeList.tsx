import Link from "next/link";
import { challenges } from "@backstack/challenges";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { challengeNumber } from "@/lib/labProgress";
import { t, type Lang } from "@/lib/i18n";

/** The seven challenges in lesson order; `passed` holds the slugs the learner has passed. */
export function ChallengeList({ lang, passed }: { lang: Lang; passed: string[] }) {
  return (
    <ol className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {challenges.map((c) => {
        const done = passed.includes(c.slug);
        return (
          <li key={c.slug} className="relative flex items-start gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2">
            <span
              className={`mt-0.5 flex size-7 flex-none items-center justify-center rounded-full border font-mono text-xs tabular-nums ${
                done ? "border-accent bg-accent text-on-accent" : "border-border-strong text-muted"
              }`}
            >
              {done ? <Icon name="check" className="size-3.5" /> : <span>{challengeNumber(c.slug)}</span>}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                {done ? <span className="font-mono text-xs text-subtle">{challengeNumber(c.slug)}</span> : null}
                <Link
                  href={`/lab/${c.slug}`}
                  transitionTypes={[PAGE_NAV]}
                  className="ring-focus text-[15px] font-semibold text-fg after:absolute after:inset-0 after:content-['']"
                >
                  {c.title}
                </Link>
                {done ? <span className="text-xs font-medium text-accent-text">{t(lang, "lab.passed")}</span> : null}
              </div>
              <p className="mt-1 text-[13px] text-muted">
                {t(lang, `lab.help.${c.help}`)} · {t(lang, "lab.afterLesson")}{" "}
                <Link
                  href={`/learn/track/${c.lesson.slug}`}
                  transitionTypes={[PAGE_NAV]}
                  className="ring-focus relative z-10 underline underline-offset-4 hover:text-fg"
                >
                  {c.lesson.title}
                </Link>
              </p>
            </div>
            <Icon name="arrow" className="mt-2 size-4 flex-none text-subtle" />
          </li>
        );
      })}
    </ol>
  );
}

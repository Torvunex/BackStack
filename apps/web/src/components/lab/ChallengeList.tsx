import Link from "next/link";
import { challenges } from "@backstack/challenges";
import { Tag } from "@/components/ui/Tag";
import { PAGE_NAV } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";

/** The seven challenges in lesson order; `passed` holds the slugs the learner has passed. */
export function ChallengeList({ lang, passed }: { lang: Lang; passed: string[] }) {
  return (
    <ol className="mt-4 flex flex-col gap-2.5">
      {challenges.map((c) => (
        <li key={c.slug} className="rounded-xl border border-border bg-surface px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href={`/lab/${c.slug}`}
              transitionTypes={[PAGE_NAV]}
              className="ring-focus text-[15px] font-semibold text-fg underline-offset-4 hover:underline"
            >
              {c.title}
            </Link>
            <span className="ml-auto flex items-center gap-1.5">
              <Tag tone="done">{t(lang, `lab.help.${c.help}`)}</Tag>
              {passed.includes(c.slug) ? <Tag tone="free">{t(lang, "lab.passed")}</Tag> : null}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-muted">
            {t(lang, "lab.afterLesson")}{" "}
            <Link
              href={`/learn/track/${c.lesson.slug}`}
              transitionTypes={[PAGE_NAV]}
              className="ring-focus underline underline-offset-4 hover:text-fg"
            >
              {c.lesson.title}
            </Link>
          </p>
        </li>
      ))}
    </ol>
  );
}

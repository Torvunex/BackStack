import { ContinueCard } from "@/components/course/ContinueCard";
import { challengeNumber, labSummary } from "@/lib/labProgress";
import { t, type Lang } from "@/lib/i18n";

/** How far through the seven challenges the learner is, and the next one to open. */
export function LabProgress({ lang, passed }: { lang: Lang; passed: string[] }) {
  const { done, total, next } = labSummary(passed);
  const pct = Math.round((done / total) * 100);
  return (
    <div className="mt-6">
      <div className="flex items-center gap-3">
        <span className="flex-none text-sm text-muted tabular-nums">{t(lang, "lab.progress", { done, total })}</span>
        <span aria-hidden="true" className="block h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </span>
      </div>
      <p className="mt-2 text-xs text-subtle">{t(lang, "lab.selfReported")}</p>
      {next ? (
        <ContinueCard lang={lang} href={`/lab/${next.slug}`} title={`${challengeNumber(next.slug)} ${next.title}`} label={t(lang, "lab.next")} />
      ) : (
        <p role="status" className="mt-6 rounded-lg border border-accent px-4 py-3 text-sm text-accent-text">
          {t(lang, "lab.allPassed")}
        </p>
      )}
    </div>
  );
}

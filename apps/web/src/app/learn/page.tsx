import Link from "next/link";
import { listLessons } from "@/lib/content";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress } from "@/lib/session";
import { t } from "@/lib/i18n";

export default async function Learn() {
  const [{ lang }, lessons, progress] = await Promise.all([getPrefs(), listLessons(), getProgress()]);
  const done = new Set(progress?.completed ?? []);
  return (
    <section>
      <h1 className="text-3xl font-bold">{t(lang, "learn.title")}</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">{t(lang, "learn.subtitle")}</p>
      {progress ? (
        <p className="mt-4 text-sm">
          🔥 {t(lang, "learn.streak")}: <strong>{progress.streak}</strong> · {done.size}/{lessons.length} {t(lang, "learn.done").toLowerCase()}
        </p>
      ) : null}
      <ol className="mt-6 space-y-3">
        {lessons.map((l) => (
          <li key={l.slug}>
            <Link
              href={`/learn/${l.slug}`}
              className="block rounded border border-neutral-200 p-4 hover:border-emerald-500 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{(lang === "bn" && l.title.bn) || l.title.en}</span>
                <span className="shrink-0 text-xs text-neutral-500">
                  {done.has(l.slug) ? `✓ ${t(lang, "learn.done")} · ` : ""}
                  {t(lang, "learn.minutes", { n: l.estimatedMinutes })}
                </span>
              </div>
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{l.summary}</p>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

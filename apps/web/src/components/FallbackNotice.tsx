import { t, type Lang } from "@/lib/i18n";

export function FallbackNotice({ lang, usedFallback }: { lang: Lang; usedFallback: boolean }) {
  if (!usedFallback) return null;
  return (
    <p role="note" className="mb-6 rounded border border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-600 dark:bg-amber-950 dark:text-amber-200">
      {t(lang, "lesson.fallback")}
    </p>
  );
}

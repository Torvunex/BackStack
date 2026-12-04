"use client";
import { useRouter } from "next/navigation";
import { THEMES, t, type Lang, type Theme } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";

export function ThemeToggle({ lang, theme }: { lang: Lang; theme: Theme }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">{t(lang, "theme.label")}</span>
      <select
        aria-label={t(lang, "theme.label")}
        value={theme}
        onChange={async (e) => {
          await savePrefs({ theme: e.target.value as Theme });
          router.refresh();
        }}
        className="rounded border border-neutral-300 bg-transparent px-2 py-1 dark:border-neutral-700"
      >
        {THEMES.map((v) => (
          <option key={v} value={v}>{t(lang, `theme.${v}`)}</option>
        ))}
      </select>
    </label>
  );
}

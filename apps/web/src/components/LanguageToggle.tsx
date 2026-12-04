"use client";
import { useRouter } from "next/navigation";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";

const NAMES: Record<Lang, string> = { en: "English", bn: "বাংলা" };

export function LanguageToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">{t(lang, "lang.label")}</span>
      <select
        aria-label={t(lang, "lang.label")}
        value={lang}
        onChange={async (e) => {
          await savePrefs({ language: e.target.value as Lang });
          router.refresh();
        }}
        className="rounded border border-neutral-300 bg-transparent px-2 py-1 dark:border-neutral-700"
      >
        {LANGS.map((v) => (
          <option key={v} value={v}>{NAMES[v]}</option>
        ))}
      </select>
    </label>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";
import { Icon, LANG_NAME, LANG_SHORT, itemClass, segmentClass, segmentGroupClass } from "./parts";

/**
 * EN / বাং for visitors who are not signed in (signed-in users have it in the
 * account menu). The sidebar rail shows only the icon, which switches to the other language.
 */
export function LanguageSwitch({ lang }: { lang: Lang }) {
  const router = useRouter();
  const labelId = useId();
  const choose = async (next: Lang) => {
    if (next === lang) return;
    await savePrefs({ language: next });
    router.refresh();
  };
  const other = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];

  return (
    <div className={`${itemClass} cursor-default hover:bg-transparent hover:text-muted`}>
      {/* Rail: a single button that switches language. */}
      <button
        type="button"
        onClick={() => choose(other)}
        aria-label={`${t(lang, "lang.label")}: ${LANG_NAME[lang]}`}
        title={`${t(lang, "lang.label")}: ${LANG_NAME[lang]}`}
        className="ring-focus hidden rounded-md hover:text-fg rail:grid"
      >
        <Icon name="language" />
      </button>
      <span className="contents rail:hidden">
        <Icon name="language" />
        <span id={labelId}>{t(lang, "lang.label")}</span>
        <span role="group" aria-labelledby={labelId} className={segmentGroupClass}>
          {LANGS.map((v) => (
            <button
              key={v}
              type="button"
              lang={v}
              aria-label={LANG_NAME[v]}
              aria-pressed={v === lang}
              onClick={() => choose(v)}
              className={segmentClass(v === lang)}
            >
              {LANG_SHORT[v]}
            </button>
          ))}
        </span>
      </span>
    </div>
  );
}

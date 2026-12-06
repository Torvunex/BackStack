"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { t, type Lang, type Theme } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";
import { Icon, itemClass } from "./parts";

const ORDER: Theme[] = ["light", "dark", "system"]; // shown as Light / Dark / Auto

/** Light / Dark / Auto. The sidebar rail shows only the icon, which cycles through the three. */
export function ThemeSwitch({ lang, theme }: { lang: Lang; theme: Theme }) {
  const router = useRouter();
  const labelId = useId();
  const [current, setCurrent] = useState(theme);
  // A server render after a change elsewhere (e.g. signing in loads the user's theme) wins.
  const [lastProp, setLastProp] = useState(theme);
  if (theme !== lastProp) {
    setLastProp(theme);
    setCurrent(theme);
  }

  const choose = async (next: Theme) => {
    if (next === current) return;
    setCurrent(next);
    document.documentElement.dataset.theme = next; // repaint now; the refresh confirms it
    await savePrefs({ theme: next });
    router.refresh();
  };
  const cycled = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];

  return (
    <div className={`${itemClass} cursor-default hover:bg-transparent hover:text-muted`}>
      {/* Rail: a single button that cycles the theme. */}
      <button
        type="button"
        onClick={() => choose(cycled)}
        aria-label={`${t(lang, "theme.label")}: ${t(lang, `theme.${current}`)}`}
        title={`${t(lang, "theme.label")}: ${t(lang, `theme.${current}`)}`}
        className="ring-focus hidden rounded-md hover:text-fg rail:grid"
      >
        <Icon name="theme" />
      </button>
      <span className="contents rail:hidden">
        <Icon name="theme" />
        <span id={labelId}>{t(lang, "theme.label")}</span>
        <span role="group" aria-labelledby={labelId} className="ml-auto flex rounded-[7px] border border-border text-[11px]">
          {ORDER.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={v === current}
              onClick={() => choose(v)}
              className={
                "ring-focus px-[7px] py-0.5 font-medium first:rounded-l-[6px] last:rounded-r-[6px] transition-colors duration-(--dur-fast) " +
                (v === current ? "bg-surface-2 text-fg" : "text-subtle hover:text-fg")
              }
            >
              {t(lang, `theme.${v}`)}
            </button>
          ))}
        </span>
      </span>
    </div>
  );
}

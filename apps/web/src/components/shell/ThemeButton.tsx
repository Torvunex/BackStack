"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { t, type Lang, type Theme } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";
import { nextTheme } from "@/lib/theme";
import { revealOrigin, switchTheme } from "@/lib/themeSwitch";
import { Icon } from "../sidebar/parts";

/** One round button that flips light and dark. CSS (`dark:`) picks the icon, so the server render never flashes. */
export function ThemeButton({ lang, theme }: { lang: Lang; theme: Theme }) {
  const router = useRouter();
  const [current, setCurrent] = useState(theme);
  // A server render after a change elsewhere (e.g. signing in loads the user's theme) wins.
  const [lastProp, setLastProp] = useState(theme);
  if (theme !== lastProp) {
    setLastProp(theme);
    setCurrent(theme);
  }

  const toggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = nextTheme(current, window.matchMedia("(prefers-color-scheme: dark)").matches);
    setCurrent(next);
    // Grow the new theme as a circle from the button. Save and refresh only once it has
    // finished, so the page refresh can't cut the animation short.
    await switchTheme(next, revealOrigin(e));
    await savePrefs({ theme: next });
    router.refresh();
  };

  const label = t(lang, "theme.toggle");
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="ring-focus grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
    >
      <Icon name="sun" className="size-4 block dark:hidden" />
      <Icon name="moon" className="size-4 hidden dark:block" />
    </button>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { t, type Lang, type Theme } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";
import { revealOrigin, switchTheme } from "@/lib/themeSwitch";
import { Icon } from "../sidebar/parts";
import { Ripple } from "@/components/ui/ripple";

const DARK_QUERY = "(prefers-color-scheme: dark)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
/** The system's dark setting; null on the server, which can't know it. */
const useSystemDark = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(DARK_QUERY).matches, () => null);

/**
 * Sun and moon in one pill, with a highlight that slides to the chosen side (Animate UI's
 * selection spring, as CSS). The highlight's place comes from the `dark:` variant, so the
 * server render is already right; clicking the other side grows the new theme as a circle.
 */
export function ThemeButton({ lang, theme }: { lang: Lang; theme: Theme }) {
  const router = useRouter();
  const systemDark = useSystemDark();
  const [current, setCurrent] = useState(theme);
  // A server render after a change elsewhere (e.g. signing in loads the user's theme) wins.
  const [lastProp, setLastProp] = useState(theme);
  if (theme !== lastProp) {
    setLastProp(theme);
    setCurrent(theme);
  }
  const showing = current === "system" ? (systemDark === null ? null : systemDark ? "dark" : "light") : current;

  const choose = async (next: "light" | "dark", e: React.MouseEvent<HTMLButtonElement>) => {
    if (next === showing) return;
    setCurrent(next);
    // Save and refresh only once the circle has finished, so the refresh can't cut it short.
    await switchTheme(next, revealOrigin(e));
    await savePrefs({ theme: next });
    router.refresh();
  };

  const option = (value: "light" | "dark") => (
    <Ripple
      type="button"
      onClick={(e) => choose(value, e)}
      aria-label={t(lang, value === "light" ? "theme.light" : "theme.dark")}
      aria-pressed={showing === value}
      title={t(lang, value === "light" ? "theme.light" : "theme.dark")}
      className={`ring-focus press-colors relative z-10 grid size-7 place-items-center rounded-full ${
        value === "light" ? "text-fg dark:text-subtle dark:hover:text-fg" : "text-subtle hover:text-fg dark:text-fg"
      }`}
    >
      <Icon name={value === "light" ? "sun" : "moon"} className="size-4" />
    </Ripple>
  );

  return (
    <div role="group" aria-label={t(lang, "theme.toggle")} className="relative flex rounded-full border border-border bg-surface p-0.5">
      <span
        aria-hidden="true"
        data-slot="theme-highlight"
        className="absolute left-0.5 top-0.5 size-7 rounded-full border border-border-strong bg-surface-2 transition-transform duration-(--dur-selection) ease-(--ease-selection) motion-reduce:transition-none dark:translate-x-full"
      />
      {option("light")}
      {option("dark")}
    </div>
  );
}

"use client";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { FLAVOR_COOKIE, parseFlavor, type CodeFlavor } from "@/lib/codeFlavor";
import { t, type Lang } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

const CHANGE = "bs:code-flavor";
const ONE_YEAR = 60 * 60 * 24 * 365;

// The choice for this page view, so switching works even if cookies are blocked.
let chosen: CodeFlavor | null = null;

function readCookie(): CodeFlavor {
  const match = document.cookie.match(new RegExp(`(?:^|; )${FLAVOR_COOKIE}=([^;]*)`));
  return parseFlavor(match?.[1]);
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  return () => window.removeEventListener(CHANGE, onChange);
}

const getSnapshot = (): CodeFlavor => chosen ?? readCookie();

/** Exported for tests. */
export function chooseFlavor(flavor: CodeFlavor) {
  chosen = flavor;
  document.cookie = `${FLAVOR_COOKIE}=${flavor}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  // Every pane and switch on the page follows.
  window.dispatchEvent(new Event(CHANGE));
}

/** The server's reading of the cookie, used until the page is interactive so nothing flips on load. */
const Initial = createContext<CodeFlavor>("ts");

function useFlavor(): CodeFlavor {
  const initial = useContext(Initial);
  return useSyncExternalStore(subscribe, getSnapshot, () => initial);
}

/** Wraps a Node lesson: `data-code-flavor` decides which pane CSS shows (globals.css). */
export function FlavorRoot({ initial, children }: { initial: CodeFlavor; children?: ReactNode }) {
  return (
    <Initial.Provider value={initial}>
      <FlavorScope>{children}</FlavorScope>
    </Initial.Provider>
  );
}

function FlavorScope({ children }: { children?: ReactNode }) {
  return <div data-code-flavor={useFlavor()}>{children}</div>;
}

const OPTIONS: { flavor: CodeFlavor; key: string }[] = [
  { flavor: "ts", key: "code.ts" },
  { flavor: "js", key: "code.js" },
];

/** TypeScript | JavaScript buttons. `label` adds the visible "Code in" text (the lesson's top switch). */
export function FlavorSwitch({ lang, label = false }: { lang: Lang; label?: boolean }) {
  const current = useFlavor();
  return (
    <span role="group" aria-label={t(lang, "code.flavor")} className="inline-flex flex-wrap items-center gap-1">
      {label ? (
        <span aria-hidden="true" className="mr-1 text-xs font-medium text-subtle">
          {t(lang, "code.flavor")}
        </span>
      ) : null}
      {OPTIONS.map(({ flavor, key }) => (
        <Button key={flavor} size="sm" variant={current === flavor ? "secondary" : "quiet"} aria-pressed={current === flavor} onClick={() => chooseFlavor(flavor)}>
          {t(lang, key)}
        </Button>
      ))}
    </span>
  );
}

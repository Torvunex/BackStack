"use client";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { FLAVOR_COOKIE, parseFlavor, type CodeFlavor } from "@/lib/codeFlavor";
import { t, type Lang } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

const CHANGE = "bs:code-flavor";
const ONE_YEAR = 60 * 60 * 24 * 365;

// The choice for this page view, so switching works even if cookies are blocked.
let chosen: CodeFlavor | null = null;
// When the learner last switched: the newly shown version fades in only right after a switch, not on page load.
let switchedAt = 0;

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
  switchedAt = Date.now();
  document.cookie = `${FLAVOR_COOKIE}=${flavor}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
  // Every pane and switch on the page follows.
  window.dispatchEvent(new Event(CHANGE));
}

type Pane = { dataset: DOMStringMap; previousElementSibling: Element | null; nextElementSibling: Element | null };

/**
 * The element that will sit where the clicked pane sits once the other version shows: its twin, which
 * remarkJsFlavor always places right next to it (TypeScript first), or the pane itself when it has none. (Other panes of
 * the other version, such as an <Only ts> paragraph, share the parent too, so it must be the neighbour.)
 */
export function anchorAfterSwitch<T extends Pane>(pane: T, flavor: CodeFlavor): T {
  // TypeScript comes first, so a TypeScript pane's twin follows it and a JavaScript pane's twin precedes it.
  const near = (flavor === "js" ? pane.nextElementSibling : pane.previousElementSibling) as T | null;
  return near?.dataset.flavor === flavor ? near : pane;
}

/**
 * Switches, keeping the clicked switch under the pointer: the lesson's earlier parts change length
 * too, which would otherwise move the code block away while the learner is looking at it.
 */
function switchFrom(button: HTMLElement, flavor: CodeFlavor) {
  const pane = button.closest<HTMLElement>("[data-flavor]");
  const before = (pane ?? button).getBoundingClientRect().top;
  // Apply the switch now (not on React's next pass), so the other pane is laid out before measuring.
  flushSync(() => chooseFlavor(flavor));
  const anchor = pane ? anchorAfterSwitch(pane, flavor) : button;
  // Layout can still shift for a few frames after the switch, so hold the anchor in place for about 0.2 s.
  let frames = 0;
  const hold = () => {
    const drift = anchor.getBoundingClientRect().top - before;
    if (Math.abs(drift) > 1) window.scrollBy({ top: drift, behavior: "instant" });
    if (++frames < 12) requestAnimationFrame(hold);
  };
  hold();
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
  const flavor = useFlavor();
  // Read at render: a switch re-renders this at once, so the mark is there as the new version appears.
  const switching = Date.now() - switchedAt < 1000;
  return (
    <div data-code-flavor={flavor} data-flavor-switching={switching ? "" : undefined}>
      {children}
    </div>
  );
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
        <Button key={flavor} size="sm" variant={current === flavor ? "secondary" : "quiet"} aria-pressed={current === flavor} onClick={(e) => switchFrom(e.currentTarget, flavor)}>
          {t(lang, key)}
        </Button>
      ))}
    </span>
  );
}

"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { CODE_LANG_KEY, readCodeLang, writeCodeLang, type CodeLang } from "@/lib/codeLang";
import { t, type Lang } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

const CHANGE = "bs:code-lang";
const LANGS: { lang: CodeLang; key: string }[] = [
  { lang: "node", key: "code.node" },
  { lang: "python", key: "code.python" },
];

// The choice for this page view. It is what makes switching work when storage is blocked.
let chosen: CodeLang | null = null;

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== CODE_LANG_KEY && e.key !== null) return;
    chosen = null; // another tab chose: read it back from storage
    onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE, onChange);
  };
}

/** Exported for tests. */
export const getSnapshot = (): CodeLang => chosen ?? readCodeLang(storage());
const getServerSnapshot = (): CodeLang => "node";

/** Exported for tests. */
export function choose(lang: CodeLang) {
  chosen = lang;
  writeCodeLang(storage(), lang);
  // Same-tab signal so every box on the page switches together.
  window.dispatchEvent(new Event(CHANGE));
}

/**
 * "In real code" box: a Node.js/Python switch around two <Code> panes.
 * It never looks at its children; CSS on `data-code-lang` hides the other pane.
 */
export function RealCode({ children, lang = "en" }: { children?: ReactNode; lang?: Lang }) {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return (
    <div data-code-lang={current} className="real-code my-5">
      <div role="group" aria-label={t(lang, "code.choose")} className="flex flex-wrap items-center gap-1.5">
        <span aria-hidden="true" className="mr-1 text-xs font-medium text-subtle">
          {t(lang, "code.choose")}
        </span>
        {LANGS.map(({ lang: l, key }) => (
          <Button key={l} size="sm" variant={current === l ? "secondary" : "quiet"} aria-pressed={current === l} onClick={() => choose(l)}>
            {t(lang, key)}
          </Button>
        ))}
      </div>
      {children}
    </div>
  );
}

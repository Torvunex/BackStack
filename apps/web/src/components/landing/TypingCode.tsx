"use client";
import { useEffect, useRef, useState } from "react";
import { SNIPPETS } from "@/lib/landing";
import { t, type Lang } from "@/lib/i18n";

const CHAR_MS = 28;
const PAUSE_MS = 1600;

/**
 * The hero's code window. It starts with the first snippet in full (so the
 * server HTML, no-JS visitors and reduced motion all see real code), pauses,
 * then types each following snippet. One setTimeout chain; only this
 * component re-renders on each character.
 */
export function TypingCode({ lang }: { lang: Lang }) {
  const [pos, setPos] = useState({ i: 0, n: SNIPPETS[0].code.length });
  const timer = useRef<number | undefined>(undefined);
  const windowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    let n = SNIPPETS[0].code.length;

    const schedule = () => {
      timer.current = window.setTimeout(step, n >= SNIPPETS[i].code.length ? PAUSE_MS : CHAR_MS);
    };
    const step = () => {
      if (n >= SNIPPETS[i].code.length) {
        i = (i + 1) % SNIPPETS.length;
        n = 0;
      } else {
        n += 1;
      }
      setPos({ i, n });
      schedule();
    };
    const stop = () => window.clearTimeout(timer.current);
    // Run only while the tab is visible and the window is on screen; resume where it left off.
    let onScreen = true;
    const sync = () => {
      stop();
      if (!document.hidden && onScreen) schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    if (windowRef.current) observer.observe(windowRef.current);

    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const current = SNIPPETS[pos.i];
  return (
    <div className="min-w-0">
      <p className="sr-only">{t(lang, "home.codeAlt")}</p>
      <div ref={windowRef} aria-hidden="true" className="overflow-hidden rounded-[14px] border border-border bg-bg shadow-[0_30px_60px_-30px_rgb(0_0_0/0.45)]">
        <div className="flex items-center gap-[7px] border-b border-border px-3.5 py-[11px] text-xs text-subtle">
          <i className="size-[9px] rounded-full bg-border" />
          <i className="size-[9px] rounded-full bg-border" />
          <i className="size-[9px] rounded-full bg-border" />
          <span className="ml-2 max-[520px]:hidden">{current.file}</span>
          <span className="ml-auto flex gap-1">
            {SNIPPETS.map((s, i) => (
              <b key={s.tab} className={`rounded-md px-2 py-px text-[11px] font-medium ${i === pos.i ? "bg-surface-2 text-fg" : ""}`}>
                {s.tab}
              </b>
            ))}
          </span>
        </div>
        {/* Tall enough for the tallest snippet once wrapped on a phone, so typing never moves the page. */}
        <pre className="min-h-[440px] min-[400px]:min-h-[380px] min-[480px]:min-h-[300px] whitespace-pre-wrap break-words px-5 pt-[18px] pb-[22px] font-mono text-[12px] leading-[1.65] text-fg md:text-[13px]">
          <code>{current.code.slice(0, pos.n)}</code>
          <span className="caret-blink ml-px inline-block h-[15px] w-[7px] bg-accent align-[-3px]" />
        </pre>
      </div>
    </div>
  );
}

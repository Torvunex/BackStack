"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { blur, transition } from "@animate-ui/react/utils/motion";
import { CopyIcon } from "@/components/icons/copy-icon";
import { t } from "@/lib/i18n";
import { Ripple } from "@/components/ui/ripple";

type CopyState = "idle" | "copied" | "failed";

/** The button's colour: quiet until clicked, green when copied, red when the browser refuses. */
export function copyTone(state: CopyState): string {
  return state === "copied" ? "text-ok" : state === "failed" ? "text-err" : "text-muted hover:text-fg";
}

/** Starts the return-to-Copy timer again, so a second click gets the full time instead of the first click's leftover. */
export function restartReset(previous: ReturnType<typeof setTimeout> | undefined, reset: () => void, ms: number) {
  clearTimeout(previous);
  return setTimeout(reset, ms);
}

/**
 * Copies one code block. Says "Copied" for 2 s, or "Copy failed" when the browser refuses. The icon
 * draws a tick (CopyIcon) and the word swaps with a short fade and blur, which stay when the device
 * asks for less motion (nothing moves).
 */
export function CopyCodeButton({ text }: { text: string }) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    timer.current = restartReset(timer.current, () => setState("idle"), 2000);
  };
  const word = t("en", state === "copied" ? "lesson.copied" : state === "failed" ? "lesson.copyFailed" : "lesson.copy");
  return (
    <Ripple
      type="button"
      onClick={copy}
      className={`ring-focus press-colors inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-colors hover:bg-surface-2 ${copyTone(state)}`}
    >
      <CopyIcon state={state === "copied" ? "copied" : "idle"} size={13} />
      {/* Screen readers get the plain word; the animated copy below briefly holds both words while they swap. */}
      <span aria-live="polite" className="sr-only">
        {word}
      </span>
      <span aria-hidden="true" className="inline-grid">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={state}
            initial={{ opacity: 0, filter: blur.icon }}
            animate={{ opacity: 1, filter: "blur(0px)", transition: transition.swap }}
            exit={{ opacity: 0, filter: blur.icon, transition: transition.swap }}
          >
            {word}
          </motion.span>
        </AnimatePresence>
      </span>
    </Ripple>
  );
}

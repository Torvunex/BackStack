"use client";

import { useState } from "react";
import { CopyIcon } from "@/components/icons/copy-icon";
import { t } from "@/lib/i18n";

/** Copies one code block. Says "Copied" for 2 s, or "Copy failed" when the browser refuses. */
export function CopyCodeButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  const word = t("en", state === "copied" ? "lesson.copied" : state === "failed" ? "lesson.copyFailed" : "lesson.copy");
  return (
    <button
      type="button"
      onClick={copy}
      className="ring-focus inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <CopyIcon state={state === "copied" ? "copied" : "idle"} size={13} />
      <span aria-live="polite">{word}</span>
    </button>
  );
}

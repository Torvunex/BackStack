"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";

/** A command to run in the terminal, with a Copy button. */
export function CommandBox({ lang, command }: { lang: Lang; command: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setState("copied");
      setTimeout(() => setState("idle"), 2_000);
    } catch {
      setState("failed");
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface p-2 pl-3.5">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-1 font-mono text-[13px] text-fg">{command}</code>
        <Button variant="secondary" size="sm" onClick={copy}>
          {t(lang, state === "copied" ? "lab.copied" : "lab.copy")}
        </Button>
      </div>
      <p role="status" className="mt-1.5 min-h-5 text-xs text-muted">
        {state === "failed" ? t(lang, "lab.copyFailed") : ""}
      </p>
    </div>
  );
}

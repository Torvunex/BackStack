import type { ReactNode } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { Feedback } from "@/lib/tryit/check";

export const lang: Lang = "en";

/** The shape every Try it box shares: kicker, title, kind tag, then the body. */
export function Card({ title, kind, children }: { title: string; kind: "pick" | "type"; children: ReactNode }) {
  return (
    <section className="not-prose my-6 overflow-hidden rounded-xl border border-border bg-surface">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-accent-text">{t(lang, "try.kicker")}</span>
        <span className="font-medium">{title}</span>
        <span className="ml-auto rounded-full border border-border px-2 py-px text-[11px] text-subtle">
          {t(lang, kind === "pick" ? "try.kind.pick" : "try.kind.type")}
        </span>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** The live feedback line: accent when right (with the reason), red when not (with the hint). */
export function FeedbackLine({ feedback, error }: { feedback: Feedback | null; error?: string }) {
  return (
    <p aria-live="polite" className="mt-3 min-h-6 text-sm">
      {feedback ? (
        feedback.ok ? (
          <>
            <span className="text-accent-text">{t(lang, feedback.key)}</span>
            {feedback.why ? <span className="mt-0.5 block text-muted">{feedback.why}</span> : null}
          </>
        ) : (
          <>
            <span className="text-red-600 dark:text-red-400">{t(lang, feedback.key, feedback.params)}</span>
            {feedback.hint || feedback.hintKey ? (
              <span className="mt-0.5 block text-muted">{feedback.hint ?? t(lang, feedback.hintKey as string)}</span>
            ) : null}
            {error ? <code className="mt-1 block whitespace-pre-wrap break-words text-xs text-muted">{error}</code> : null}
          </>
        )
      ) : null}
    </p>
  );
}

export const fieldClass =
  "ring-focus w-full resize-y rounded-[10px] border border-border bg-surface-2 px-3 py-2.5 font-mono text-[13.5px] leading-[1.55] text-fg";

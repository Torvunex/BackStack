"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";

/** Each hint stays out of the page until the learner asks for it. */
export function Hints({ lang, hints }: { lang: Lang; hints: string[] }) {
  const [shown, setShown] = useState<number[]>([]);
  return (
    <ol className="mt-3 flex flex-col gap-2.5">
      {hints.map((hint, i) => (
        <li key={i}>
          {shown.includes(i) ? (
            <p className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm text-muted">
              <span className="font-medium text-fg">{t(lang, "lab.hintLabel", { n: i + 1 })}. </span>
              {hint}
            </p>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setShown((s) => [...s, i])}>
              {t(lang, "lab.showHint", { n: i + 1 })}
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}

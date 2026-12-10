"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { LessonMeta } from "@backstack/shared";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";

export type SkipScope = "foundation" | "track";

/** The PUT body for one list: only that scope's slugs are replaced. */
export const skipBody = (scope: SkipScope, ticked: Iterable<string>) => ({ scope, slugs: [...ticked] });

export function SkipMode({
  lang,
  lessons,
  completed,
  skipped,
  scope,
  backHref,
}: {
  lang: Lang;
  lessons: Pick<LessonMeta, "slug" | "title" | "summary">[];
  completed: string[];
  skipped: string[];
  scope: SkipScope;
  backHref: string;
}) {
  const router = useRouter();
  const done = new Set(completed);
  // Drop stale skips (lessons removed since, or completed): saving them back would be rejected.
  const [ticked, setTicked] = useState(() => {
    const known = new Set(lessons.map((l) => l.slug));
    return new Set(skipped.filter((s) => known.has(s) && !done.has(s)));
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  function toggle(slug: string) {
    setTicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(slug)) next.add(slug);
      return next;
    });
  }

  async function save() {
    setBusy(true);
    setError(false);
    const res = await apiRequest<{ skipped: string[] }>("/api/v1/progress/skips", {
      method: "PUT",
      body: skipBody(scope, ticked),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError(true);
    router.push(backHref);
    router.refresh();
  }

  return (
    <div>
      <p className="text-sm text-muted">{t(lang, "skip.hint")}</p>
      <ul className="mt-5 space-y-2.5 pb-24">
        {lessons.map((l, i) => {
          const isDone = done.has(l.slug);
          const checked = isDone || ticked.has(l.slug);
          const title = l.title.en;
          return (
            <li key={l.slug} className="fade-up" style={{ "--i": i } as React.CSSProperties}>
              <label
                className={`flex items-center gap-3.5 rounded-xl border px-4 py-3.5 ${
                  isDone ? "border-border opacity-60" : "lift cursor-pointer border-border hover:border-accent"
                } bg-surface`}
              >
                <input
                  type="checkbox"
                  className="ring-focus size-4 flex-none accent-emerald-500"
                  checked={checked}
                  disabled={isDone}
                  onChange={() => toggle(l.slug)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-fg">{title}</span>
                  <span className="mt-0.5 block text-[12.5px] text-muted">{l.summary}</span>
                </span>
                {isDone ? (
                  <span className="flex flex-none items-center gap-1 text-xs text-muted">
                    <Icon name="check" className="size-3.5" />
                    {t(lang, "tag.done")}
                  </span>
                ) : null}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-0 -mx-1 flex items-center justify-between gap-3 border-t border-border bg-bg/95 px-1 py-3 backdrop-blur">
        <div className="text-sm">
          <span role="status" className="font-medium text-fg">{t(lang, "skip.selected", { n: ticked.size })}</span>
          {error ? <span role="alert" className="ml-3 text-muted">{t(lang, "skip.error")}</span> : null}
        </div>
        <Button variant="primary" loading={busy} onClick={save}>
          {t(lang, "skip.done")}
        </Button>
      </div>
    </div>
  );
}

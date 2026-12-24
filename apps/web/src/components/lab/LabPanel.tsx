"use client";
// The sliding terminal on the right edge of every site page: one row per Lab challenge,
// a green check for each one the learner has passed. A status list, not a shell.
import Link from "next/link";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { t, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { panelRows, type PanelPass } from "./panel";
import { formatDate } from "./steps";
import { Ripple } from "@/components/ui/ripple";

interface Props {
  lang: Lang;
  id: string;
  open: boolean;
  signedOut: boolean;
  /** The learner's passes, or null when they could not be loaded (or nobody is signed in). */
  passes: PanelPass[] | null;
  onClose: () => void;
}

export function LabPanel({ lang, id, open, signedOut, passes, onClose }: Props) {
  const rows = passes ? panelRows(passes) : [];
  const done = rows.filter((r) => r.passedAt !== null).length;
  return (
    <section
      id={id}
      aria-label={t(lang, "labPanel.title")}
      inert={!open}
      data-open={open ? "true" : "false"}
      className={cn(
        "fixed bottom-0 right-0 top-14 z-30 flex w-full max-w-[22rem] flex-col border-l border-border bg-surface",
        "transition-transform duration-[450ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none",
        open ? "translate-x-0" : "invisible translate-x-full",
      )}
    >
      <div className="flex items-center gap-2.5 border-b border-border px-3.5 py-2.5 text-[13px]">
        <Icon name="terminal" className="size-[15px]" />
        <span className="font-medium">{t(lang, "labPanel.title")}</span>
        {passes ? <span className="font-mono text-subtle">{done} of {rows.length}</span> : null}
        <Ripple
          type="button"
          onClick={onClose}
          aria-label={t(lang, "labPanel.close")}
          className="ring-focus press-colors ml-auto grid size-7 place-items-center rounded-md text-subtle hover:bg-surface-2 hover:text-fg"
        >
          <Icon name="close" className="size-4" />
        </Ripple>
      </div>
      <div className="overflow-auto px-[18px] pb-[18px] pt-3.5 text-[13.5px]">
        {signedOut ? (
          <p className="text-muted">
            <Link href="/login" transitionTypes={[PAGE_NAV]} className="ring-focus underline underline-offset-4 hover:text-fg">
              {t(lang, "labPanel.signIn")}
            </Link>
          </p>
        ) : passes === null ? (
          <p className="text-muted">{t(lang, "labPanel.unavailable")}</p>
        ) : (
          <>
            <div aria-hidden="true" className="mb-3 font-mono text-subtle">
              <span className="text-ok">$</span> backstack-lab list --passed
            </div>
            <ul className="grid gap-[11px]">
              {rows.map((r) => (
                <li key={r.slug} data-passed={r.passedAt ? "true" : "false"} className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-[22px] flex-none place-items-center rounded-full",
                      r.passedAt ? "bg-ok text-bg" : "border-[1.5px] border-border",
                    )}
                  >
                    {r.passedAt ? <Icon name="check" className="size-3 stroke-[2.5]" /> : null}
                  </span>
                  <Link
                    href={`/lab/${r.slug}`}
                    transitionTypes={[PAGE_NAV]}
                    className={cn("ring-focus text-[15px] underline-offset-4 hover:underline", r.passedAt ? "text-fg" : "text-muted")}
                  >
                    <span className="sr-only">{r.passedAt ? t(lang, "labPanel.passedLabel") : t(lang, "labPanel.notPassedLabel")} </span>
                    {r.slug.slice(0, 2)} {r.title}
                  </Link>
                  {r.passedAt ? (
                    <small className="ml-auto text-xs text-subtle">{t(lang, "labPanel.passedOn", { date: formatDate(r.passedAt) })}</small>
                  ) : null}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-2.5 border-t border-dashed border-border pt-3 text-muted">
              <span className="font-mono">{t(lang, "labPanel.summary", { done, total: rows.length })}</span>
              <div aria-hidden="true" className="h-[5px] flex-1 overflow-hidden rounded-full bg-surface-2">
                <i className="block h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${rows.length ? (done / rows.length) * 100 : 0}%` }} />
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

"use client";
// The window on a challenge page. It is a status display, not a terminal: the learner runs the
// command in their own terminal, and the checks show up here while it runs. Three panes slide:
// Run it (the command), Running (checks arriving), Result (how the last run ended).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WindowBar } from "@/components/landing/SlidingTerminal";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CommandBox } from "./CommandBox";
import { paneFor, pollDelay, rowsFor, shouldRefresh, summaryFor, type LiveRun, type Pane, type Row } from "./liveRun";

const PANES: Pane[] = ["run", "running", "result"];

/** What a finished check looks like when the learner has not linked a computer yet. */
const EXAMPLE_STATES: Row["state"][] = ["pass", "pass", "pass", "fail", "skipped"];

function RowList({ lang, rows, example = false }: { lang: Lang; rows: Row[]; example?: boolean }) {
  const word: Record<Row["state"], string> = {
    pass: t(lang, "lab.live.pass"),
    fail: t(lang, "lab.live.fail"),
    skipped: t(lang, "lab.live.skipped"),
    pending: t(lang, "lab.live.pending"),
  };
  const tone: Record<Row["state"], string> = {
    pass: "border-ok text-ok",
    fail: "border-red-600/50 text-red-700 dark:border-red-400/50 dark:text-red-300",
    skipped: "border-border text-subtle",
    pending: "border-border text-subtle",
  };
  return (
    <ul className="flex flex-col gap-2" aria-label={example ? t(lang, "lab.live.example") : undefined}>
      {rows.map((row, i) => (
        <li key={i} className="flex flex-col gap-0.5">
          <div className="flex items-start gap-2.5">
            <span className={cn("mt-px shrink-0 rounded-full border px-2 text-[11px] leading-5", tone[row.state])}>{word[row.state]}</span>
            <span className="min-w-0 break-words text-fg">{row.name}</span>
          </div>
          {row.state === "fail" && row.message ? <span className="ml-0 break-words pl-1 text-xs text-muted sm:ml-[60px]">{row.message}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export function LiveTerminal({
  lang,
  slug,
  stepNames,
  command,
  deviceName,
  initialRun,
  serverNow,
}: {
  lang: Lang;
  slug: string;
  stepNames: string[];
  command: string;
  /** The first linked computer's name, or null when none is linked. */
  deviceName: string | null;
  initialRun: LiveRun | null;
  /** The API's clock (ms) when initialRun was read. The server render and the browser start from the same value, so they agree. */
  serverNow: number;
}) {
  const router = useRouter();
  const [run, setRun] = useState<LiveRun | null>(initialRun);
  const [now, setNow] = useState(serverNow);
  const latest = useRef<LiveRun | null>(initialRun);

  useEffect(() => {
    if (!deviceName) return; // nothing can report without a linked computer
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    const visible = () => document.visibilityState === "visible";

    function schedule() {
      clearTimeout(timer);
      const delay = pollDelay(latest.current, visible());
      if (stopped || delay === null) return; // a hidden tab asks again when it shows
      timer = setTimeout(tick, delay);
    }

    function apply(next: LiveRun | null, apiNow: number) {
      const before = latest.current;
      latest.current = next;
      setRun(next);
      setNow(apiNow);
      // The pass is saved before the run says "passed", so a refresh now shows the Passed tag.
      if (shouldRefresh(before, next)) router.refresh();
    }

    async function tick() {
      controller?.abort();
      controller = new AbortController();
      try {
        const res = await apiRequest<{ run: LiveRun | null; now?: string }>(`/api/v1/lab/runs/${encodeURIComponent(slug)}`, { method: "GET", signal: controller.signal });
        if (!stopped && res.ok && res.data) {
          const apiNow = Date.parse(res.data.now ?? "");
          apply(res.data.run, Number.isNaN(apiNow) ? Date.now() : apiNow);
        }
      } catch {
        // Keep the last state; the next tick tries again.
      }
      schedule();
    }

    function onVisibility() {
      clearTimeout(timer);
      if (visible()) void tick();
      else controller?.abort();
    }

    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [deviceName, slug, router]);

  const pane = paneFor(run, now);
  const index = PANES.indexOf(pane);
  const rows = rowsFor(stepNames, run);
  const summary = summaryFor(rows, lang);
  const example = rowsFor(stepNames, null).map((row, i) => ({ ...row, state: EXAMPLE_STATES[i % EXAMPLE_STATES.length]! }));

  const status =
    pane === "running"
      ? t(lang, "lab.live.statusRunning", { summary })
      : pane === "result"
        ? t(lang, run?.status === "stopped" ? "lab.live.statusStopped" : "lab.live.statusDone", { summary })
        : "";

  const paneClass = "w-1/3 shrink-0 px-5 py-[18px] font-mono text-[13px] leading-[1.7]";
  const title = (key: string) => <h3 className="mb-2.5 font-sans text-xs text-subtle">{t(lang, key)}</h3>;

  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <WindowBar title={`~/lab/${slug}`} />
        <div className="overflow-hidden">
          <div
            className="flex w-[300%] transition-transform duration-700 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(-${(index * 100) / 3}%)` }}
          >
            <section className={paneClass} aria-label={t(lang, "lab.live.paneRun")} inert={pane !== "run"}>
              {title("lab.live.paneRun")}
              <CommandBox lang={lang} command={command} />
              {deviceName ? (
                <p className="mt-1 font-sans text-xs text-muted">{t(lang, "lab.live.linked", { name: deviceName })}</p>
              ) : (
                <>
                  <p className="mt-1 font-sans text-sm text-muted">{t(lang, "lab.live.firstPass")}</p>
                  <p className="mb-2.5 mt-4 font-sans text-xs text-subtle">
                    {t(lang, "lab.live.example")}: {t(lang, "lab.live.exampleLead")}
                  </p>
                  <RowList lang={lang} rows={example} example />
                </>
              )}
              {deviceName && run && pane === "run" ? (
                <p className="mt-3 font-sans text-xs text-muted">
                  {run.status === "stopped" ? t(lang, "lab.live.lastRunStopped") : t(lang, "lab.live.lastRun", { summary })}
                </p>
              ) : null}
            </section>

            <section className={paneClass} aria-label={t(lang, "lab.live.paneRunning")} inert={pane !== "running"}>
              {title("lab.live.paneRunning")}
              {run?.deviceName ? <p className="mb-3 font-sans text-xs text-muted">{t(lang, "lab.live.runningOn", { name: run.deviceName })}</p> : null}
              <RowList lang={lang} rows={rows} />
            </section>

            <section className={paneClass} aria-label={t(lang, "lab.live.paneResult")} inert={pane !== "result"}>
              {title("lab.live.paneResult")}
              <RowList lang={lang} rows={rows} />
              <p className="mt-3 font-sans text-sm text-fg">{run?.status === "stopped" ? t(lang, "lab.live.stopped") : summary}</p>
              <p className="mt-1 font-sans text-xs text-muted">{t(lang, "lab.live.again")}</p>
            </section>
          </div>
        </div>
      </div>
      <p role="status" className="mt-1.5 min-h-5 text-xs text-muted">
        {status}
      </p>
    </div>
  );
}

// Pure logic for the live window on a Lab challenge page: which pane to show, what each row says,
// and how often to ask the API. No React, so it is tested directly.
import { t, type Lang } from "@/lib/i18n";

export type LiveRun = {
  status: "running" | "passed" | "failed" | "stopped";
  checks: { name: string; ok: boolean; message: string }[];
  deviceName: string;
  startedAt: string;
  updatedAt: string;
};

export type Pane = "run" | "running" | "result";
export type Row = { name: string; state: "pass" | "fail" | "skipped" | "pending"; message: string };

/** A finished run counts as a fresh result for this long; after that the window shows the command again. */
export const RESULT_MS = 10 * 60_000;

export function paneFor(run: LiveRun | null, now: number): Pane {
  if (!run) return "run";
  // The API already reads an abandoned "running" run as "stopped", so "running" here is trusted.
  if (run.status === "running") return "running";
  return now - Date.parse(run.updatedAt) <= RESULT_MS ? "result" : "run";
}

/** One row per step of the challenge: its check if it has been reported, otherwise pending. */
export function rowsFor(stepNames: string[], run: LiveRun | null): Row[] {
  return stepNames.map((name, i) => {
    const check = run?.checks[i];
    if (!check) return { name, state: "pending", message: "" };
    if (check.ok) return { name, state: "pass", message: "" };
    return { name, state: check.message.startsWith("skipped") ? "skipped" : "fail", message: check.message };
  });
}

export function summaryFor(rows: Row[], lang: Lang = "en"): string {
  return t(lang, "lab.live.summary", { passed: rows.filter((r) => r.state === "pass").length, total: rows.length });
}

/** Milliseconds until the next poll, or null to stop polling (a hidden tab catches up when it shows again). */
export function pollDelay(run: LiveRun | null, visible: boolean): number | null {
  if (!visible) return null;
  return run?.status === "running" ? 1000 : 3000;
}

/**
 * Whether the page should refresh to show the saved pass. The pass is saved before a run says "passed",
 * and a fast run can start and finish between two polls, so any new "passed" run counts, not only the
 * running-to-passed step.
 */
export function shouldRefresh(prev: LiveRun | null, next: LiveRun | null): boolean {
  if (next?.status !== "passed") return false;
  return prev?.status !== "passed" || prev.updatedAt !== next.updatedAt;
}

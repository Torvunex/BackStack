import "server-only";
import { cache } from "react";
import { serverGet } from "./session";
import type { LabDevice } from "@/components/lab/Devices";
import type { LiveRun } from "@/components/lab/liveRun";

export interface LabPass {
  challenge: string;
  version: number;
  passedAt: string;
}

/** `unavailable` = the API could not say, so the page says so instead of showing "nothing passed". */
export type LabResult<T> = { status: "ok"; items: T[] } | { status: "unavailable" };

export const getLabPasses = cache(async (): Promise<LabResult<LabPass>> => {
  const r = await serverGet<{ passes: LabPass[] }>("/api/v1/lab/passes");
  return r.kind === "ok" ? { status: "ok", items: r.data.passes ?? [] } : { status: "unavailable" };
});

export const getLabDevices = cache(async (): Promise<LabResult<LabDevice>> => {
  const r = await serverGet<{ devices: LabDevice[] }>("/api/v1/lab/devices");
  return r.kind === "ok" ? { status: "ok", items: r.data.devices ?? [] } : { status: "unavailable" };
});

/** The learner's latest run of a challenge (or null) and the API's clock, so ages are judged by one clock. */
export const getLabRun = cache(async (slug: string): Promise<{ run: LiveRun | null; now: number }> => {
  const r = await serverGet<{ run: LiveRun | null; now?: string }>(`/api/v1/lab/runs/${encodeURIComponent(slug)}`);
  if (r.kind !== "ok") return { run: null, now: Date.now() };
  const now = r.data.now ? Date.parse(r.data.now) : NaN;
  return { run: r.data.run ?? null, now: Number.isNaN(now) ? Date.now() : now };
});

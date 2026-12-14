import "server-only";
import { cache } from "react";
import { serverGet } from "./session";
import type { LabDevice } from "@/components/lab/Devices";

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

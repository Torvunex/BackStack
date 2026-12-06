import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { SERVER_API_URL, type ApiUser } from "./api";
import type { Session } from "./access";

const SERVER_FETCH_TIMEOUT_MS = 5_000;

type Fetched<T> = { kind: "ok"; data: T } | { kind: "noAuth" } | { kind: "unavailable" };

async function serverGet<T>(path: string): Promise<Fetched<T>> {
  const token = (await cookies()).get("bs_session")?.value;
  if (!token) return { kind: "noAuth" };
  try {
    const res = await fetch(`${SERVER_API_URL}${path}`, {
      headers: { cookie: `bs_session=${token}` },
      cache: "no-store",
      // A sleeping API host can take ~50s to wake; don't hold the page that long.
      signal: AbortSignal.timeout(SERVER_FETCH_TIMEOUT_MS),
    });
    if (res.status === 401) return { kind: "noAuth" };
    if (!res.ok) return { kind: "unavailable" };
    return { kind: "ok", data: (await res.json()) as T };
  } catch {
    return { kind: "unavailable" }; // timeout / network error: we cannot tell who this is
  }
}

/** signedOut = no cookie or 401; unknown = API unreachable, timed out or 5xx. */
export const getSession = cache(async (): Promise<Session> => {
  const r = await serverGet<{ user: ApiUser }>("/api/v1/auth/me");
  if (r.kind === "ok") return { status: "signedIn", user: r.data.user };
  return { status: r.kind === "noAuth" ? "signedOut" : "unknown" };
});

export interface Progress {
  completed: string[];
  skipped: string[];
  streak: number;
}

export const getProgress = cache(async (): Promise<Progress | null> => {
  const r = await serverGet<Progress>("/api/v1/progress");
  return r.kind === "ok" ? { ...r.data, skipped: r.data.skipped ?? [] } : null;
});

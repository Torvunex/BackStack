import "server-only";
import { cookies } from "next/headers";
import { SERVER_API_URL, type ApiUser } from "./api";

const SERVER_FETCH_TIMEOUT_MS = 5_000;

async function serverGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get("bs_session")?.value;
  if (!token) return null;
  try {
    const res = await fetch(`${SERVER_API_URL}${path}`, {
      headers: { cookie: `bs_session=${token}` },
      cache: "no-store",
      // A sleeping API host can take ~50s to wake; don't hold the page that long.
      signal: AbortSignal.timeout(SERVER_FETCH_TIMEOUT_MS),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null; // API down: render as signed out rather than crash
  }
}

export async function getUser(): Promise<ApiUser | null> {
  return (await serverGet<{ user: ApiUser }>("/api/v1/auth/me"))?.user ?? null;
}

export async function getProgress(): Promise<{ completed: string[]; streak: number } | null> {
  return serverGet("/api/v1/progress");
}

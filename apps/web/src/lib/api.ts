/** Base URL of the API as seen from the browser. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
/** Base URL of the API as seen from the Next.js server. */
export const SERVER_API_URL = process.env.API_URL ?? API_URL;

export interface ApiUser {
  id: string;
  email: string;
  displayName: string;
  timezone: string;
  xp: number;
  language: string;
  theme: string;
  onboarded: boolean;
}

/** Browser-side JSON request that sends the session cookie. */
export async function apiRequest<T>(path: string, init: { method: string; body?: unknown }) {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method,
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data: data as T | null };
}

/** Only allow same-site relative redirects (blocks `//evil.com` and absolute URLs). */
export const safeNext = (next: string | null | undefined, fallback = "/learn") =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;

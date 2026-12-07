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
export async function apiRequest<T>(
  path: string,
  init: { method: string; body?: unknown; signal?: AbortSignal },
) {
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method,
    signal: init.signal,
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data: data as T | null };
}

const SAFE_NEXT_BASE = "http://safe-next.invalid";

/**
 * Only allow same-site relative redirects. Blocks `//evil.com`, absolute URLs, backslashes and
 * control characters (browsers strip tab/newline, so `/\t/evil.com` would become `//evil.com`),
 * then re-checks the parsed URL stays on the same origin.
 */
export function safeNext(next: string | null | undefined, fallback = "/learn"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (/[\u0000-\u001F\u007F\\]/.test(next)) return fallback;
  let url: URL;
  try {
    url = new URL(next, SAFE_NEXT_BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== SAFE_NEXT_BASE) return fallback;
  const result = `${url.pathname}${url.search}${url.hash}`;
  // Dot segments collapse during parsing ("/.//evil.com" -> "//evil.com"), so re-check what we return.
  return result.startsWith("//") || result.startsWith("/\\") ? fallback : result;
}

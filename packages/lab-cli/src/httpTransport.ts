import type { Transport } from "@backstack/challenges";

const REQUEST_TIMEOUT_MS = 5000;

/** Sends the engine's requests to the learner's server. Rejects on a refused or reset connection, and with a TimeoutError after 5 s. */
export function httpTransport(baseUrl: string, timeoutMs = REQUEST_TIMEOUT_MS): Transport["http"] {
  const base = baseUrl.replace(/\/+$/, "");
  return async (req) => {
    const res = await fetch(base + req.path, {
      method: req.method,
      headers: req.headers,
      ...(req.body !== undefined ? { body: req.body } : {}),
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const headers: Record<string, string> = {};
    res.headers.forEach((value, name) => {
      if (name.toLowerCase() !== "set-cookie") headers[name.toLowerCase()] = value;
    });
    const cookies = res.headers.getSetCookie();
    if (cookies.length) headers["set-cookie"] = cookies.join(", ");
    return { status: res.status, headers, text: await res.text() };
  };
}

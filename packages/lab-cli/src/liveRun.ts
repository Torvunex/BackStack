// Tells the BackStack challenge page how a check is going, so its terminal window can show it live.
// Best effort: nothing in here may slow down, fail or print anything during a check.

export type LiveStatus = "running" | "passed" | "failed" | "stopped";
export type LiveCheck = { name: string; ok: boolean; message: string };

const MAX_MESSAGE = 300;

/** What the API can store: no control characters (Postgres jsonb refuses NUL), cut by characters so an emoji is never split. */
function clean(message: string): string {
  return Array.from(message.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, ""))
    .slice(0, MAX_MESSAGE)
    .join("");
}

const NEVER_RAN = "stopped before this check ran";

/** The checks that really ran: everything before the first one the engine never started. Later rows only say "skipped". */
export function checksThatRan<T extends { message: string }>(checks: T[]): T[] {
  const i = checks.findIndex((c) => c.message.startsWith(NEVER_RAN));
  return i === -1 ? checks : checks.slice(0, i);
}

/** Sends one state of a run to the API. Throws when the API can't be reached. */
export function putRun(
  opts: { apiBase: string; token: string; challenge: string; version: number },
  state: { status: LiveStatus; checks: LiveCheck[] },
  signal: AbortSignal,
): Promise<Response> {
  return fetch(`${opts.apiBase}/api/v1/lab/runs/${encodeURIComponent(opts.challenge)}`, {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${opts.token}` },
    body: JSON.stringify({
      version: opts.version,
      status: state.status,
      checks: state.checks.map((c) => ({ name: c.name, ok: c.ok, message: clean(c.message) })),
    }),
    signal,
  });
}

export function createRunReporter(opts: {
  apiBase: string;
  token: string;
  challenge: string;
  version: number;
  /** Per request. A sleeping API must not hold up the learner's terminal for long. */
  timeoutMs?: number;
}): {
  /** Never throws and never waits. Only the newest state waiting to be sent is kept. */
  update(status: LiveStatus, checks: LiveCheck[]): void;
  /** Resolves once everything sent so far has been delivered, or given up on. */
  done(): Promise<void>;
} {
  let pending: { status: LiveStatus; checks: LiveCheck[] } | null = null;
  let sending: Promise<void> | null = null;
  let givenUp = false;
  let inflight: AbortController | undefined;
  const timeoutMs = opts.timeoutMs ?? 3000;

  async function send(state: { status: LiveStatus; checks: LiveCheck[] }): Promise<void> {
    const controller = (inflight = new AbortController());
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await putRun(opts, state, controller.signal);
      // Old API, unlinked computer, rate limit: all mean "stop trying", not "tell the learner".
      if (!res.ok) givenUp = true;
    } catch {
      givenUp = true;
    } finally {
      clearTimeout(timer);
    }
  }

  async function pump(): Promise<void> {
    while (pending && !givenUp) {
      const state = pending;
      pending = null;
      await send(state);
    }
    pending = null;
    sending = null;
  }

  return {
    update(status, checks) {
      if (givenUp) return;
      pending = { status, checks: [...checks] };
      sending ??= pump();
    },
    async done() {
      if (!sending) return;
      // One overall deadline: whatever is still in flight or waiting is given up on, so the end of a run never waits twice.
      const deadline = setTimeout(() => {
        givenUp = true;
        pending = null;
        inflight?.abort();
      }, timeoutMs);
      try {
        while (sending) await sending;
      } finally {
        clearTimeout(deadline);
      }
    },
  };
}

// Tells the BackStack challenge page how a check is going, so its terminal window can show it live.
// Best effort: nothing in here may slow down, fail or print anything during a check.

export type LiveStatus = "running" | "passed" | "failed" | "stopped";
export type LiveCheck = { name: string; ok: boolean; message: string };

const MAX_MESSAGE = 300;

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
  const url = `${opts.apiBase}/api/v1/lab/runs/${encodeURIComponent(opts.challenge)}`;
  let pending: { status: LiveStatus; checks: LiveCheck[] } | null = null;
  let sending: Promise<void> | null = null;
  let givenUp = false;

  async function send(state: { status: LiveStatus; checks: LiveCheck[] }): Promise<void> {
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "content-type": "application/json", authorization: `Bearer ${opts.token}` },
        body: JSON.stringify({
          version: opts.version,
          status: state.status,
          checks: state.checks.map((c) => ({ name: c.name, ok: c.ok, message: c.message.slice(0, MAX_MESSAGE) })),
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
      });
      // Old API, unlinked computer, rate limit: all mean "stop trying", not "tell the learner".
      if (!res.ok) givenUp = true;
    } catch {
      givenUp = true;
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
      while (sending) await sending;
    },
  };
}

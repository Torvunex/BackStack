export type LinkDeps = {
  apiBase: string;
  webBase: string;
  deviceName: string;
  out: (line: string) => void;
  signal?: AbortSignal;
  /** Replaced in tests so the loop does not wait in real time. */
  sleep?: (ms: number) => Promise<void>;
  fetch?: typeof fetch;
};

export type LinkResult = { token: string } | { error: string };

const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
  });

/** "ABCD1234" shown as "ABCD-1234". */
export function formatUserCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export async function linkComputer(deps: LinkDeps): Promise<LinkResult> {
  const f = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms) => defaultSleep(ms, deps.signal));
  const post = (path: string, body: unknown, signal?: AbortSignal) =>
    f(`${deps.apiBase}/api/v1/lab${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });

  let start: { deviceCode: string; userCode: string; interval: number };
  try {
    const res = await post("/link/start", { deviceName: deps.deviceName.slice(0, 60) || "my computer" }, deps.signal);
    if (res.status === 429) return { error: "Too many link requests from this network. Try again in an hour." };
    if (res.status !== 201) return { error: `Could not start linking (the server answered ${res.status}).` };
    start = (await res.json()) as typeof start;
  } catch {
    return { error: `Could not reach ${deps.apiBase} to link this computer.` };
  }

  deps.out(`Open ${deps.webBase}/lab/link and enter the code ${formatUserCode(start.userCode)}`);
  deps.out("The code works once and expires in 10 minutes. Waiting for you to enter it...");

  const waitMs = Math.max(1, start.interval || 2) * 1000;
  for (;;) {
    await sleep(waitMs);
    if (deps.signal?.aborted) return { error: "Stopped before the computer was linked." };
    let res: Response;
    try {
      res = await post("/link/token", { deviceCode: start.deviceCode }, deps.signal);
    } catch {
      if (deps.signal?.aborted) return { error: "Stopped before the computer was linked." };
      continue; // a network blip: keep waiting
    }
    if (res.status === 200) {
      const { token } = (await res.json()) as { token: string };
      return { token };
    }
    if (res.status === 410) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return { error: body.error ?? "This code has expired. Run the command again." };
    }
    if (res.status !== 202 && res.status !== 429) return { error: `Linking failed (the server answered ${res.status}).` };
    await res.body?.cancel();
  }
}

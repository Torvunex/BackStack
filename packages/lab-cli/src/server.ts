import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";

export type RunningServer = { baseUrl: string; stop(): Promise<void>; output(): string[] };

export class ServerStartError extends Error {
  constructor(
    public reason: "exited" | "timeout",
    public lastLines: string[],
    public pid?: number,
  ) {
    super(reason === "exited" ? "the server stopped before it answered" : "the server did not answer in time");
    this.name = "ServerStartError";
  }
}

type DetectOpts = {
  start?: string;
  platform?: NodeJS.Platform;
  exists?: (p: string) => boolean;
  readJson?: (p: string) => unknown;
};

type Start = { command: string; how: string; timeoutMs?: number };

export function detectStart(dir: string, opts: DetectOpts = {}): Start | { error: string } {
  if (opts.start) return { command: opts.start, how: "--start" };
  const platform = opts.platform ?? process.platform;
  const exists = opts.exists ?? ((p: string) => fs.existsSync(p));
  const readJson =
    opts.readJson ??
    ((p: string) => {
      try {
        return JSON.parse(fs.readFileSync(p, "utf8"));
      } catch {
        return undefined;
      }
    });
  const at = (f: string) => path.join(dir, f);

  if (exists(at("package.json"))) {
    const pkg = readJson(at("package.json")) as { scripts?: { start?: unknown } } | undefined;
    if (typeof pkg?.scripts?.start === "string") return { command: "npm start", how: 'the "start" script in package.json' };
  }
  if (exists(at("server.ts"))) {
    return exists(at(".env"))
      ? { command: "npx tsx --env-file=.env server.ts", how: "server.ts with .env (lesson 08)" }
      : { command: "npx tsx server.ts", how: "server.ts" };
  }
  if (exists(at("main.py"))) {
    const win = platform === "win32";
    if (exists(at(".venv"))) {
      return { command: win ? ".venv\\Scripts\\python.exe main.py" : ".venv/bin/python main.py", how: "main.py with the .venv Python" };
    }
    return { command: win ? "py main.py" : "python3 main.py", how: "main.py" };
  }
  // The first run downloads modules and compiles, which takes much longer than starting a script.
  if (exists(at("go.mod"))) return { command: "go run .", how: "go.mod", timeoutMs: 120000 };
  if (exists(at("Cargo.toml"))) return { command: "cargo run", how: "Cargo.toml", timeoutMs: 300000 };
  return {
    error:
      'I could not tell how to start your server. I looked for a "start" script in package.json, a server.ts file, a main.py file, a go.mod file and a Cargo.toml file. ' +
      'Tell me directly, for example: --start "node server.js"',
  };
}

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
  });
}

const POLL_MS = 250;
const LINES_KEPT = 20;

async function answers(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://localhost:${port}/health`, { redirect: "manual", signal: AbortSignal.timeout(1000) });
    await res.body?.cancel();
    return true;
  } catch {
    return false;
  }
}

function killTree(pid: number): Promise<void> {
  return new Promise((resolve) => {
    if (process.platform === "win32") {
      execFile("taskkill", ["/pid", String(pid), "/T", "/F"], () => resolve());
      return;
    }
    const send = (sig: NodeJS.Signals) => {
      try {
        process.kill(-pid, sig);
      } catch {
        /* already gone */
      }
    };
    send("SIGTERM");
    const timer = setTimeout(() => {
      send("SIGKILL");
      resolve();
    }, 2000);
    const poll = setInterval(() => {
      try {
        process.kill(-pid, 0);
      } catch {
        clearInterval(poll);
        clearTimeout(timer);
        resolve();
      }
    }, 50);
    timer.unref?.();
  });
}

export async function startServer(
  cmd: string,
  opts: { cwd: string; env: Record<string, string>; port: number; timeoutMs?: number; signal?: AbortSignal },
): Promise<RunningServer> {
  const timeoutMs = opts.timeoutMs ?? 20000;
  const child = spawn(cmd, {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env, PORT: String(opts.port) },
    shell: true,
    detached: process.platform !== "win32",
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const pid = child.pid;
  if (pid === undefined) {
    await new Promise((r) => child.once("error", r));
    throw new ServerStartError("exited", ["could not start: " + cmd]);
  }

  const lines: string[] = [];
  const partial = { out: "", err: "" };
  const feed = (key: "out" | "err") => (chunk: Buffer) => {
    const parts = (partial[key] + chunk.toString()).split(/\r?\n/);
    partial[key] = parts.pop() ?? "";
    for (const l of parts) if (l.trim()) lines.push(l);
    if (lines.length > LINES_KEPT) lines.splice(0, lines.length - LINES_KEPT);
  };
  child.stdout!.on("data", feed("out"));
  child.stderr!.on("data", feed("err"));
  const tail = () => {
    const rest = [partial.out, partial.err].filter((l) => l.trim());
    return [...lines, ...rest].slice(-LINES_KEPT);
  };

  let exited = false;
  const exitP = new Promise<void>((resolve) => {
    child.once("exit", () => {
      exited = true;
      resolve();
    });
    child.once("error", () => {
      exited = true;
      resolve();
    });
  });

  let stopping: Promise<void> | undefined;
  const stop = () => (stopping ??= killTree(pid).then(() => (exited ? undefined : Promise.race([exitP, new Promise((r) => setTimeout(r, 1000))])) as Promise<void>));

  const onAbort = () => void stop();
  if (opts.signal?.aborted) onAbort();
  else opts.signal?.addEventListener("abort", onAbort, { once: true });

  const deadline = Date.now() + timeoutMs;
  try {
    for (;;) {
      if (exited || opts.signal?.aborted) {
        await Promise.race([new Promise((r) => child.once("close", r)), new Promise((r) => setTimeout(r, 150))]);
        throw new ServerStartError("exited", tail(), pid);
      }
      if (await answers(opts.port)) break;
      if (Date.now() >= deadline) throw new ServerStartError("timeout", tail(), pid);
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  } catch (err) {
    await stop();
    throw err;
  }

  return { baseUrl: `http://localhost:${opts.port}`, stop, output: tail };
}

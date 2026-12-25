import { challenges, getChallenge, runChallenge, type Challenge } from "@backstack/challenges";
import { Interrupted, isYes, type Ask } from "./confirm.ts";
import { readConfig, tokenFor, update } from "./config.ts";
import { httpTransport } from "./httpTransport.ts";
import { databaseKey, describeDb, prepareLabDb, readLabDatabaseUrl, sameDatabase, sqlTransport } from "./labDb.ts";
import { linkComputer } from "./link.ts";
import { checksThatRan, createRunReporter, putRun, type LiveCheck } from "./liveRun.ts";
import { formatCheck, summaryLine } from "./output.ts";
import { detectStart, freePort, ServerStartError, startServer, type RunningServer } from "./server.ts";

export type CheckArgs = { slug: string; start?: string; noSave: boolean; dir: string };

export type CheckDeps = {
  out: (line: string) => void;
  ask: Ask;
  configDir: string;
  env: Record<string, string | undefined>;
  apiBase: string;
  webBase: string;
  deviceName: string;
  color: boolean;
  /** False when stdin is not a terminal: nobody can answer questions or open the link page. */
  interactive: boolean;
  signal?: AbortSignal;
  /** Replaced in tests. */
  startServer?: typeof startServer;
  sleep?: (ms: number) => Promise<void>;
};

export const EXIT_OK = 0;
export const EXIT_FAILED = 1;
export const EXIT_SETUP = 2;
export const EXIT_INTERRUPTED = 130;

const LAB_DB_HELP = [
  "This challenge needs a separate Lab database, and LAB_DATABASE_URL is not set.",
  "Make a second, empty database (on Neon, a new branch or project works; locally, run: createdb backstack_lab),",
  "then put its address in LAB_DATABASE_URL, either in your environment or in your project's .env file.",
  "The command erases every table in that database, so never point it at data you want to keep.",
];

export function listChallenges(out: (line: string) => void): void {
  for (const c of challenges) out(`${c.slug.padEnd(22)} ${c.title}`);
}

async function savePassSafely(ch: Challenge, deps: CheckDeps, checks: LiveCheck[]): Promise<void> {
  try {
    await savePass(ch, deps, checks);
  } catch (e) {
    deps.out(e instanceof Interrupted || deps.signal?.aborted ? "Not saved." : `Not saved: ${e instanceof Error ? e.message : "unknown error"}`);
  }
}

async function savePass(ch: Challenge, deps: CheckDeps, checks: LiveCheck[]): Promise<void> {
  const { out, configDir, apiBase, signal } = deps;
  if (!deps.interactive && !tokenFor(readConfig(configDir), apiBase)) {
    out("Run this in a terminal to save the pass to your account.");
    return;
  }
  let token = tokenFor(readConfig(configDir), apiBase);
  if (!token) {
    const answer = await deps.ask("Save this pass to your BackStack account? (Y/n) ");
    if (!isYes(answer, true)) return;
    const linked = await linkComputer({
      apiBase,
      webBase: deps.webBase,
      deviceName: deps.deviceName,
      out,
      ...(signal ? { signal } : {}),
      ...(deps.sleep ? { sleep: deps.sleep } : {}),
    });
    if ("error" in linked) {
      out(`Not saved: ${linked.error}`);
      return;
    }
    token = linked.token;
    update(configDir, (c) => ({ ...c, token: linked.token, apiUrl: apiBase }));
    out("This computer is linked.");
  }
  const timeout = () => AbortSignal.any([AbortSignal.timeout(10000), ...(signal ? [signal] : [])]);
  const notSaved = async (res: Response) => {
    if (res.status === 429) return out("Not saved: too many requests right now. Run the command again in a few minutes.");
    if (res.status === 401) {
      update(deps.configDir, ({ token: _gone, apiUrl: _api, ...rest }) => rest);
      return out("Not saved: this computer is no longer linked to your account. Run the command again to link it.");
    }
    const reason = res.status < 500 ? ((await res.json().catch(() => null)) as { error?: unknown } | null)?.error : undefined;
    out(typeof reason === "string" ? `Not saved: ${reason}` : `Not saved: the BackStack server answered ${res.status}.`);
  };
  try {
    // The API saves a pass only with a complete run from this computer behind it, so send that first and wait for it.
    // Live updates are best effort and may have been lost (a sleeping API) or never sent (linked just now).
    const run = await putRun({ apiBase, token, challenge: ch.slug, version: ch.version }, { status: "running", checks }, timeout());
    if (!run.ok) return await notSaved(run);
    const res = await fetch(`${apiBase}/api/v1/lab/passes`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ challenge: ch.slug, version: ch.version }),
      signal: timeout(),
    });
    if (res.status === 201) out("First pass! Saved to your account.");
    else if (res.status === 200) out("Saved to your account.");
    else await notSaved(res);
  } catch {
    out(signal?.aborted ? "Not saved." : `Not saved: could not reach ${apiBase}. Your pass is real; run the command again when you are online.`);
  }
}

/** Runs one challenge against the learner's project. Returns the process exit code. */
export async function runCheck(args: CheckArgs, deps: CheckDeps): Promise<number> {
  const { out, signal } = deps;
  const ch = getChallenge(args.slug);
  if (!ch) {
    out(`There is no challenge called "${args.slug}". The challenges are:`);
    listChallenges(out);
    return EXIT_SETUP;
  }

  const start = detectStart(args.dir, args.start ? { start: args.start } : {});
  if ("error" in start) {
    out(start.error);
    return EXIT_SETUP;
  }

  let serverEnv: Record<string, string> = {};
  let sql: ReturnType<typeof sqlTransport> | undefined;
  if (ch.needsDatabase) {
    const { lab, mains } = readLabDatabaseUrl(args.dir, deps.env);
    if (!lab) {
      for (const l of LAB_DB_HELP) out(l);
      return EXIT_SETUP;
    }
    if (mains.some((m) => sameDatabase(lab, m))) {
      out("LAB_DATABASE_URL is the same database as DATABASE_URL. The Lab erases its database, so it needs its own.");
      out("Point LAB_DATABASE_URL at a separate, empty database and run the command again.");
      return EXIT_SETUP;
    }
    const key = databaseKey(lab);
    if (!readConfig(deps.configDir).erasedOk.includes(key)) {
      let answer: string | null;
      try {
        answer = await deps.ask(`This will erase everything in database ${describeDb(lab)}. Type yes to continue: `);
      } catch (e) {
        if (!(e instanceof Interrupted)) throw e;
        out("Stopped. Nothing was changed.");
        return EXIT_INTERRUPTED;
      }
      if (answer?.trim().toLowerCase() !== "yes") {
        out("Nothing was changed. Run the command again when you are ready.");
        return EXIT_SETUP;
      }
      update(deps.configDir, (c) => ({ ...c, erasedOk: [...c.erasedOk, key] }));
    }
    try {
      await prepareLabDb(lab, ch.setupSql!);
    } catch (e) {
      out(`Could not prepare the Lab database ${describeDb(lab)}: ${e instanceof Error ? e.message : "unknown error"}`);
      return EXIT_SETUP;
    }
    serverEnv = { DATABASE_URL: lab };
    sql = sqlTransport(lab);
  }

  out(`Starting your server: ${start.command} (${start.how})`);
  const port = await freePort();
  let server: RunningServer;
  try {
    server = await (deps.startServer ?? startServer)(start.command, {
      cwd: args.dir,
      env: { ...serverEnv, PORT: String(port) },
      port,
      ...(start.timeoutMs ? { timeoutMs: start.timeoutMs } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (e) {
    if (signal?.aborted) {
      out("Stopped.");
      return EXIT_INTERRUPTED;
    }
    if (!(e instanceof ServerStartError)) throw e;
    if (e.reason === "timeout") {
      out(`Your server did not answer on port ${port} within ${(start.timeoutMs ?? 20000) / 1000} seconds.`);
      out("Your server must listen on the port in the PORT environment variable (process.env.PORT, os.environ[\"PORT\"], os.Getenv(\"PORT\")), not a fixed one.");
    } else {
      out("Your server stopped before it answered.");
    }
    if (e.lastLines.length) {
      out(e.reason === "timeout" ? "Its last 20 lines of output:" : "Its last output:");
      for (const l of e.lastLines) out(`  ${l}`);
    }
    return EXIT_SETUP;
  }

  // A linked computer also tells the challenge page how the run is going, so it can show the checks live.
  // --no-save means "do not talk to my account", so it turns this off too.
  const liveToken = args.noSave ? undefined : tokenFor(readConfig(deps.configDir), deps.apiBase);
  const live = liveToken ? createRunReporter({ apiBase: deps.apiBase, token: liveToken, challenge: ch.slug, version: ch.version }) : undefined;
  let reported: LiveCheck[] = [];
  live?.update("running", []);

  let passed = false;
  try {
    const result = await runChallenge(
      ch,
      { http: httpTransport(server.baseUrl), ...(sql ? { sql } : {}) },
      {
        ...(signal ? { signal } : {}),
        // Collected even when nothing is linked yet: linking at the end still sends the whole run.
        onCheck: (check) => {
          reported = [...reported, check];
          live?.update("running", reported);
        },
      },
    );
    const ran = result.checks.filter((c) => !c.message.startsWith("stopped before this check ran"));
    if (signal?.aborted) {
      for (const c of ran) out(formatCheck(c, deps.color));
      out("Stopped.");
      live?.update("stopped", checksThatRan(result.checks));
      await live?.done();
      return EXIT_INTERRUPTED;
    }
    for (const c of result.checks) out(formatCheck(c, deps.color));
    if (result.checks.some((c) => c.serverFault)) {
      const lines = server.output().slice(-10);
      if (lines.length) {
        out("Your server printed this just before:");
        for (const l of lines) out(`  ${l}`);
      }
    }
    out(summaryLine(result.checks));
    passed = result.passed;
  } finally {
    await server.stop();
  }

  if (!passed) live?.update("failed", reported);
  if (passed && !args.noSave) {
    // Let earlier live updates land first, so none arrives after the complete run sent with the pass.
    await live?.done();
    await savePassSafely(ch, deps, reported);
  }
  // "passed" goes last, after the pass is saved, so the page finds the pass when it refreshes.
  if (passed) live?.update("passed", reported);
  await live?.done();
  return passed ? EXIT_OK : EXIT_FAILED;
}

export function logout(configDir: string, out: (line: string) => void): void {
  const had = readConfig(configDir).token;
  update(configDir, ({ token: _t, apiUrl: _a, ...rest }) => rest);
  out(had ? "This computer is no longer linked to your account." : "This computer was not linked.");
}

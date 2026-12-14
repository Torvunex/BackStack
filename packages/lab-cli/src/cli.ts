import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { listChallenges, logout, runCheck, EXIT_SETUP } from "./check.ts";
import { askOnTerminal } from "./confirm.ts";
import { defaultConfigDir } from "./config.ts";
import { useColor } from "./output.ts";

const HELP = `backstack-lab: check your BackStack challenge solutions against your own running server.

Usage:
  backstack-lab check <slug> [--start "<command>"] [--no-save] [--dir <path>]
  backstack-lab list
  backstack-lab logout
  backstack-lab --help

Run "check" inside your project folder. It starts your server on a free port, runs the
challenge's checks, and stops the server. A full pass can be saved to your BackStack account.

Exit codes: 0 all checks passed, 1 a check failed, 2 a setup problem, 130 stopped with Ctrl+C.`;

async function main(): Promise<number> {
  const out = (line: string) => console.log(line);
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        start: { type: "string" },
        "no-save": { type: "boolean" },
        dir: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (e) {
    out(e instanceof Error ? e.message : String(e));
    out(HELP);
    return EXIT_SETUP;
  }
  const [command, slug] = parsed.positionals;
  if (parsed.values.help || !command) {
    out(HELP);
    return command || parsed.values.help ? 0 : EXIT_SETUP;
  }
  const configDir = defaultConfigDir();
  if (command === "list") {
    listChallenges(out);
    return 0;
  }
  if (command === "logout") {
    logout(configDir, out);
    return 0;
  }
  if (command !== "check" || !slug) {
    out(command === "check" ? "Tell me which challenge to check, for example: backstack-lab check 01-health-check" : `Unknown command "${command}".`);
    out(HELP);
    return EXIT_SETUP;
  }

  const apiBase = (process.env.BACKSTACK_API_URL ?? "https://back-stack.vercel.app").replace(/\/+$/, "");
  const webBase = (process.env.BACKSTACK_WEB_URL ?? apiBase).replace(/\/+$/, "");
  const controller = new AbortController();
  process.once("SIGINT", () => controller.abort());
  const code = await runCheck(
    {
      slug,
      noSave: Boolean(parsed.values["no-save"]),
      dir: path.resolve(parsed.values.dir ?? process.cwd()),
      ...(parsed.values.start ? { start: parsed.values.start } : {}),
    },
    {
      out,
      ask: askOnTerminal,
      configDir,
      env: process.env,
      apiBase,
      webBase,
      deviceName: os.hostname(),
      interactive: Boolean(process.stdin.isTTY),
      color: useColor(process.env, process.stdout.isTTY),
      signal: controller.signal,
    },
  );
  return code;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(EXIT_SETUP);
  },
);

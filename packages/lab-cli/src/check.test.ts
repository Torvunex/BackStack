import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getChallenge } from "@backstack/challenges";
import { Interrupted } from "./confirm.ts";
import { runCheck, type CheckDeps } from "./check.ts";
import { readConfig, writeConfig } from "./config.ts";
import { fakeApi } from "./fakeApi.ts";
import { databaseKey } from "./labDb.ts";
import { ServerStartError } from "./server.ts";
import { ensureLocalDb } from "./testDb.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const reference01 = path.join(here, "..", "..", "challenges", "solutions", "01-health-check", "node");
// Inside the package so the copied server still finds express in the repo's node_modules.
const scratch = path.join(here, "..", ".tmp-tests");

let api: Awaited<ReturnType<typeof fakeApi>>;
let n = 0;
const folder = () => {
  const d = path.join(scratch, `t${++n}`);
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const projectWithReference = () => {
  const d = folder();
  for (const f of ["server.ts", "package.json"]) fs.copyFileSync(path.join(reference01, f), path.join(d, f));
  return d;
};
const brokenProject = () => {
  const d = folder();
  fs.writeFileSync(
    path.join(d, "server.mjs"),
    'import http from "node:http";\nhttp.createServer((q,r)=>{r.setHeader("content-type","application/json");r.end(\'{"status":"down"}\')}).listen(Number(process.env.PORT));\n',
  );
  return d;
};

afterEach(async () => {
  await api?.close();
});
beforeAll(() => fs.rmSync(scratch, { recursive: true, force: true }));
afterAll(() => fs.rmSync(scratch, { recursive: true, force: true }));

function setup(over: Partial<CheckDeps> & { token?: boolean; answers?: string[] } = {}) {
  const lines: string[] = [];
  const questions: string[] = [];
  const answers = [...(over.answers ?? [])];
  const configDir = folder();
  if (over.token) writeConfig(configDir, { token: "stored-token", apiUrl: api.url, erasedOk: [] });
  const deps: CheckDeps = {
    out: (l) => lines.push(l),
    ask: async (q) => (questions.push(q), answers.shift() ?? ""),
    configDir,
    env: {},
    apiBase: api.url,
    webBase: "http://web.test",
    deviceName: "test-pc",
    color: false,
    interactive: true,
    sleep: async () => {},
    ...over,
  };
  return { deps, lines, questions, configDir };
}

describe("check, no database", () => {
  it("a full pass with a linked computer exits 0 and saves once", async () => {
    api = await fakeApi({ passStatus: 201 });
    const { deps, lines } = setup({ token: true });
    const code = await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps);
    expect(code).toBe(0);
    expect(lines.some((l) => l.startsWith("Starting your server: npx tsx server.ts"))).toBe(true);
    expect(lines.some((l) => /^\d+ of \d+ checks passed$/.test(l))).toBe(true);
    expect(lines).toContain("First pass! Saved to your account.");
    expect(api.passes()).toHaveLength(1);
    expect(api.passes()[0]).toMatchObject({ auth: "Bearer stored-token", body: { challenge: "01-health-check", version: 1 } });
  }, 60000);

  it("a repeat pass says Saved to your account.", async () => {
    api = await fakeApi({ passStatus: 200 });
    const { deps, lines } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(lines).toContain("Saved to your account.");
  }, 60000);

  it("without a token it offers to link, then saves", async () => {
    api = await fakeApi({ tokenAnswers: [202, 200], passStatus: 201 });
    const { deps, lines, questions, configDir } = setup({ answers: ["y"] });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(questions).toEqual(["Save this pass to your BackStack account? (Y/n) "]);
    expect(lines).toContain("Open http://web.test/lab/link and enter the code ABCD-2345");
    expect(readConfig(configDir)).toMatchObject({ token: "tok-123", apiUrl: api.url });
    expect(api.passes()[0]!.auth).toBe("Bearer tok-123");
    // Linked only at the end, it still sends the whole run before the pass, so the API can accept it.
    const before = api.seen.slice(0, api.seen.indexOf(api.passes()[0]!)).filter((s) => s.method === "PUT");
    expect(before.at(-1)).toMatchObject({ auth: "Bearer tok-123", body: { status: "running" } });
    expect((before.at(-1)!.body as { checks: unknown[] }).checks).toHaveLength(getChallenge("01-health-check")!.steps.length);
  }, 60000);

  it("declining the save question calls nothing", async () => {
    api = await fakeApi();
    const { deps } = setup({ answers: ["n"] });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(api.seen).toHaveLength(0);
  }, 60000);

  it("end of input at the save question means no: nothing is linked or saved", async () => {
    api = await fakeApi();
    const { deps } = setup({ ask: async () => null });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(api.seen).toHaveLength(0);
  }, 60000);

  it("Ctrl+C at the save question prints Not saved and keeps exit 0", async () => {
    api = await fakeApi();
    const { deps, lines } = setup({
      ask: async () => {
        throw new Interrupted();
      },
    });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(lines).toContain("Not saved.");
    expect(api.seen).toHaveLength(0);
  }, 60000);

  it("with no terminal and no token it skips the question and says why", async () => {
    api = await fakeApi();
    const { deps, lines, questions } = setup({ interactive: false });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(questions).toEqual([]);
    expect(lines).toContain("Run this in a terminal to save the pass to your account.");
    expect(api.seen).toHaveLength(0);
  }, 60000);

  it("a save that cannot reach the API prints Not saved and keeps exit 0", async () => {
    api = await fakeApi();
    const { deps, lines } = setup({ token: true, apiBase: "http://127.0.0.1:1" });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(lines.some((l) => l.startsWith("Not saved: "))).toBe(true);
  }, 60000);

  it("--no-save does not call the API or ask", async () => {
    api = await fakeApi();
    const { deps, questions } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: true, dir: projectWithReference() }, deps)).toBe(0);
    expect(api.seen).toHaveLength(0);
    expect(questions).toEqual([]);
  }, 60000);

  it("a 401 deletes the stored token but keeps exit 0", async () => {
    api = await fakeApi({ passStatus: 401 });
    const { deps, lines, configDir } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(lines.some((l) => l.includes("no longer linked"))).toBe(true);
    expect(readConfig(configDir).token).toBeUndefined();
  }, 60000);

  it("a refused pass prints the server's reason", async () => {
    api = await fakeApi({ passStatus: 409 });
    const { deps, lines } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(lines).toContain("Not saved: the server refused this pass");
  }, 60000);

  it("a 429 on saving says to wait, not 'the server answered 429'", async () => {
    api = await fakeApi({ passStatus: 429 });
    const { deps, lines } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(lines.some((l) => l.startsWith("Not saved: too many requests"))).toBe(true);
    expect(lines.some((l) => l.includes("answered 429"))).toBe(false);
  }, 60000);

  it("ignores a token issued by a different API address", async () => {
    api = await fakeApi();
    const { deps, questions, configDir } = setup({ answers: ["n"] });
    writeConfig(configDir, { token: "other", apiUrl: "http://elsewhere.test", erasedOk: [] });
    await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps);
    expect(questions).toHaveLength(1);
    expect(api.seen).toHaveLength(0);
  }, 60000);

  it("a broken server exits 1, shows the failure and does not save", async () => {
    api = await fakeApi();
    const { deps, lines } = setup({ token: true });
    const code = await runCheck({ slug: "01-health-check", start: "node server.mjs", noSave: false, dir: brokenProject() }, deps);
    expect(code).toBe(1);
    expect(lines.some((l) => l.startsWith("FAIL "))).toBe(true);
    // A linked computer reports the failed run to the challenge page, but never saves a pass.
    expect(api.passes()).toHaveLength(0);
  }, 60000);

  it("a failing check prints its name, what was sent and what came back", async () => {
    api = await fakeApi();
    const { deps, lines } = setup();
    const d = folder();
    fs.writeFileSync(
      path.join(d, "server.mjs"),
      'import http from "node:http";\nhttp.createServer((q,r)=>{r.statusCode=404;r.end(\'{"error":"no"}\')}).listen(Number(process.env.PORT));\n',
    );
    await runCheck({ slug: "03-validate-input", start: "node server.mjs", noSave: true, dir: d }, deps);
    const fail = lines.find((l) => l.startsWith("FAIL "))!;
    expect(fail).toBe('FAIL A good title is accepted — POST /todos should answer 200 or 201, got 404 (sent {"title":"Buy milk"}) (the server answered: {"error":"no"})');
    expect(lines).toContain("FAIL An empty title is refused with an error message — skipped: an earlier check failed");
    expect(lines.filter((l) => l.startsWith("FAIL ")).every((l) => l.includes(" — "))).toBe(true);
  }, 60000);

  it("a 5xx answer shows the server's last output under the failures", async () => {
    api = await fakeApi();
    const { deps, lines } = setup();
    const d = folder();
    fs.writeFileSync(
      path.join(d, "server.mjs"),
      'import http from "node:http";\nhttp.createServer((q,r)=>{console.error("TypeError: cannot read x of undefined");r.statusCode=500;r.end("oops")}).listen(Number(process.env.PORT));\n',
    );
    expect(await runCheck({ slug: "01-health-check", start: "node server.mjs", noSave: true, dir: d }, deps)).toBe(1);
    const at = lines.indexOf("Your server printed this just before:");
    expect(at).toBeGreaterThan(-1);
    expect(lines.slice(at).some((l) => l.includes("TypeError: cannot read x of undefined"))).toBe(true);
  }, 60000);

  it("a 4xx failure does not print the server output", async () => {
    api = await fakeApi();
    const { deps, lines } = setup();
    await runCheck({ slug: "01-health-check", start: "node server.mjs", noSave: true, dir: brokenProject() }, deps);
    expect(lines).not.toContain("Your server printed this just before:");
  }, 60000);

  it("an unknown slug exits 2 and lists the valid ones", async () => {
    api = await fakeApi();
    const { deps, lines } = setup();
    expect(await runCheck({ slug: "nope", noSave: false, dir: folder() }, deps)).toBe(2);
    expect(lines.some((l) => l.includes("01-health-check"))).toBe(true);
    expect(lines.some((l) => l.includes("07-admin-and-paging"))).toBe(true);
  });

  it("no start command exits 2", async () => {
    api = await fakeApi();
    const { deps } = setup();
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: folder() }, deps)).toBe(2);
  });

  it("a server that exits at once exits 2 with its last output", async () => {
    api = await fakeApi();
    const { deps, lines } = setup();
    const code = await runCheck(
      { slug: "01-health-check", start: 'node -e "console.error(\'boom: missing module\');process.exit(1)"', noSave: false, dir: folder() },
      deps,
    );
    expect(code).toBe(2);
    expect(lines).toContain("Your server stopped before it answered.");
    expect(lines.some((l) => l.includes("boom: missing module"))).toBe(true);
  }, 30000);

  it("a timeout reminds about PORT and shows the output", async () => {
    api = await fakeApi();
    const { deps, lines } = setup({
      startServer: async () => {
        throw new ServerStartError("timeout", ["listening on 3000"]);
      },
    });
    expect(await runCheck({ slug: "01-health-check", start: "x", noSave: false, dir: folder() }, deps)).toBe(2);
    expect(lines.some((l) => l.includes("within 20 seconds"))).toBe(true);
    expect(lines.some((l) => l.includes("PORT"))).toBe(true);
    expect(lines).toContain("  listening on 3000");
  });

  it("waits longer for a Go project, and says how long it waited", async () => {
    api = await fakeApi();
    const dir = folder();
    fs.writeFileSync(path.join(dir, "go.mod"), "module notes-api\n");
    let waited: number | undefined;
    const { deps, lines } = setup({
      startServer: async (_cmd, opts) => {
        waited = opts.timeoutMs;
        throw new ServerStartError("timeout", []);
      },
    });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir }, deps)).toBe(2);
    expect(waited).toBe(120000);
    expect(lines.some((l) => l.includes("within 120 seconds"))).toBe(true);
    expect(lines.some((l) => l.includes('os.Getenv("PORT")'))).toBe(true);
  });
});

describe("check, database challenges", () => {
  let labUrl: string;
  const never = async () => {
    throw new Error("no process should have been started");
  };
  let spawned = 0;
  const countingStart: CheckDeps["startServer"] = async () => {
    spawned++;
    throw new ServerStartError("exited", ["stopped"]);
  };
  beforeAll(async () => {
    labUrl = await ensureLocalDb("backstack_lab_test");
  });
  const canary = async (create: boolean) => {
    const c = new pg.Client({ connectionString: labUrl });
    await c.connect();
    try {
      if (create) await c.query("create table if not exists canary (id int)");
      return (await c.query("select to_regclass('public.canary') as t")).rows[0].t as string | null;
    } finally {
      await c.end();
    }
  };

  it("missing LAB_DATABASE_URL exits 2 before starting anything", async () => {
    api = await fakeApi();
    const { deps, lines } = setup({ startServer: never as CheckDeps["startServer"], env: {} });
    expect(await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, deps)).toBe(2);
    expect(lines.some((l) => l.includes("LAB_DATABASE_URL"))).toBe(true);
  });

  it("LAB_DATABASE_URL equal to DATABASE_URL exits 2 and never prints the address", async () => {
    api = await fakeApi();
    spawned = 0;
    const { deps, lines } = setup({ startServer: countingStart, env: { LAB_DATABASE_URL: labUrl, DATABASE_URL: labUrl } });
    expect(await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, deps)).toBe(2);
    expect(spawned).toBe(0);
    expect(lines.some((l) => l.includes("same database as DATABASE_URL"))).toBe(true);
    expect(lines.join("\n")).not.toContain("backstack_dev_password");
  });

  it("declining the erase prompt exits 2 and leaves the database untouched", async () => {
    api = await fakeApi();
    spawned = 0;
    await canary(true);
    const { deps, questions, configDir } = setup({ startServer: countingStart, env: { LAB_DATABASE_URL: labUrl }, answers: ["no"] });
    expect(await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, deps)).toBe(2);
    expect(questions[0]).toMatch(/^This will erase everything in database backstack_lab_test on localhost\. Type yes to continue: $/);
    expect(await canary(false)).toBe("canary");
    expect(spawned).toBe(0);
    expect(readConfig(configDir).erasedOk).toEqual([]);
  });

  it("Ctrl+C at the erase prompt stops with 130 and leaves the database untouched", async () => {
    api = await fakeApi();
    spawned = 0;
    await canary(true);
    const { deps } = setup({
      startServer: countingStart,
      env: { LAB_DATABASE_URL: labUrl },
      ask: async () => {
        throw new Interrupted();
      },
    });
    expect(await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, deps)).toBe(130);
    expect(await canary(false)).toBe("canary");
    expect(spawned).toBe(0);
  });

  it("end of input at the erase prompt declines", async () => {
    api = await fakeApi();
    await canary(true);
    const { deps } = setup({ startServer: countingStart, env: { LAB_DATABASE_URL: labUrl }, ask: async () => null });
    expect(await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, deps)).toBe(2);
    expect(await canary(false)).toBe("canary");
  });

  it("typing yes erases once, remembers that database, and does not ask again", async () => {
    api = await fakeApi();
    await canary(true);
    const first = setup({ startServer: countingStart, env: { LAB_DATABASE_URL: labUrl }, answers: ["yes"] });
    expect(await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, first.deps)).toBe(2); // the fake server "exits"
    expect(await canary(false)).toBeNull();
    expect(readConfig(first.configDir).erasedOk).toEqual([databaseKey(labUrl)]);

    const second = setup({ startServer: countingStart, env: { LAB_DATABASE_URL: labUrl } });
    writeConfig(second.configDir, { erasedOk: [databaseKey(labUrl)] });
    await runCheck({ slug: "05-persist-notes", start: "x", noSave: false, dir: folder() }, second.deps);
    expect(second.questions).toEqual([]);
  });
});

describe("check, live run reports", () => {
  const status = (s: { body: unknown }) => (s.body as { status: string }).status;
  const checkCount = (s: { body: unknown }) => (s.body as { checks: unknown[] }).checks.length;

  it("a linked computer reports running, each check, then passed after the pass is saved", async () => {
    api = await fakeApi({ passStatus: 201 });
    const { deps } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    const runs = api.runs();
    expect(runs[0]).toMatchObject({ auth: "Bearer stored-token", url: "/api/v1/lab/runs/01-health-check", body: { version: 1, status: "running", checks: [] } });
    expect(runs.map(status).slice(0, -1).every((s) => s === "running")).toBe(true);
    expect(status(runs.at(-1)!)).toBe("passed");
    const counts = runs.map(checkCount);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(api.seen.indexOf(runs.at(-1)!)).toBeGreaterThan(api.seen.indexOf(api.passes()[0]!));
  }, 60000);

  it("a failing run ends as failed and saves nothing", async () => {
    api = await fakeApi();
    const { deps } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", start: "node server.mjs", noSave: false, dir: brokenProject() }, deps)).toBe(1);
    expect(status(api.runs().at(-1)!)).toBe("failed");
    expect(api.passes()).toHaveLength(0);
  }, 60000);

  it("Ctrl+C during the checks reports the run as stopped and saves nothing", async () => {
    api = await fakeApi({ passStatus: 201 });
    const { deps } = setup({ token: true });
    // Answers the readiness probe at once, then hangs, so the run is still going when it is stopped.
    const d = folder();
    fs.writeFileSync(
      path.join(d, "server.mjs"),
      "import http from \"node:http\";\nlet n = 0;\nhttp.createServer((q, r) => { if (n++ === 0) return r.end(\"{}\"); setTimeout(() => r.end(\"{}\"), 30000); }).listen(Number(process.env.PORT));\n",
    );
    const stop = new AbortController();
    const done = runCheck({ slug: "01-health-check", start: "node server.mjs", noSave: false, dir: d }, { ...deps, signal: stop.signal });
    await vi.waitFor(() => expect(api.runs().length).toBeGreaterThan(0), { timeout: 20000 });
    stop.abort();
    expect(await done).toBe(130);
    expect(status(api.runs().at(-1)!)).toBe("stopped");
    expect(api.passes()).toHaveLength(0);
  }, 60000);

  it("Ctrl+C in a longer run reports only the checks that ran, in order, so the API accepts it", async () => {
    api = await fakeApi({ passStatus: 201 });
    const { deps } = setup({ token: true });
    const d = folder();
    // Probe, then the first check passes, then every request hangs.
    fs.writeFileSync(
      path.join(d, "server.mjs"),
      "import http from \"node:http\";\nlet n = 0;\nhttp.createServer((q, r) => { n++; r.setHeader(\"content-type\", \"application/json\"); if (n === 1) return r.end(\"{}\"); if (n === 2) { r.statusCode = 201; return r.end(JSON.stringify({ title: \"Buy milk\", id: 1 })); } setTimeout(() => r.end(\"{}\"), 30000); }).listen(Number(process.env.PORT));\n",
    );
    const stop = new AbortController();
    const done = runCheck({ slug: "03-validate-input", start: "node server.mjs", noSave: false, dir: d }, { ...deps, signal: stop.signal });
    await vi.waitFor(() => expect(api.runs().some((r) => checkCount(r) >= 1)).toBe(true), { timeout: 20000 });
    stop.abort();
    expect(await done).toBe(130);
    const stepNames = getChallenge("03-validate-input")!.steps.map((x) => x.name);
    for (const r of api.runs()) {
      const names = (r.body as { checks: { name: string }[] }).checks.map((c) => c.name);
      expect(names).toEqual(stepNames.slice(0, names.length));
    }
    expect(status(api.runs().at(-1)!)).toBe("stopped");
  }, 60000);

  it("a computer that is not linked sends no run updates", async () => {
    api = await fakeApi();
    const { deps } = setup({ answers: ["n"] });
    await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps);
    expect(api.runs()).toHaveLength(0);
  }, 60000);

  it("--no-save sends no run updates", async () => {
    api = await fakeApi();
    const { deps } = setup({ token: true });
    await runCheck({ slug: "01-health-check", noSave: true, dir: projectWithReference() }, deps);
    expect(api.runs()).toHaveLength(0);
  }, 60000);

  it("sends the complete run, and waits for it to arrive, before saving the pass", async () => {
    // A slow run route: a CLI that didn't wait would send the pass before the run was stored.
    api = await fakeApi({ passStatus: 201, runDelayMs: 300 });
    const { deps } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    const passAt = api.seen.indexOf(api.passes()[0]!);
    const final = api.runs().filter((r) => api.seen.indexOf(r) < passAt).at(-1)!;
    expect(status(final)).toBe("running");
    expect(checkCount(final)).toBe(getChallenge("01-health-check")!.steps.length);
    expect(api.replied(final)).toBeLessThanOrEqual(api.arrived(api.passes()[0]!));
  }, 60000);

  it("a run route that refuses the run means the pass is not saved, and says why", async () => {
    api = await fakeApi({ passStatus: 201, runStatus: 500 });
    const { deps, lines } = setup({ token: true });
    expect(await runCheck({ slug: "01-health-check", noSave: false, dir: projectWithReference() }, deps)).toBe(0);
    expect(api.passes()).toHaveLength(0);
    expect(lines).toContain("Not saved: the BackStack server answered 500.");
  }, 60000);
});

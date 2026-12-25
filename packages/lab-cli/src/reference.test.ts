import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { getChallenge, runChallenge } from "@backstack/challenges";
import { freePort, startServer } from "./server.ts";
import { httpTransport } from "./httpTransport.ts";
import { prepareLabDb, sqlTransport } from "./labDb.ts";
import { ensureLocalDb } from "./testDb.ts";

const challengesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "challenges");
const solution = (slug: string, lang: "node" | "python" | "go") => path.join(challengesDir, "solutions", slug, lang);
const broken = (file: string) => path.join(challengesDir, "test", "broken", file).replace(/\\/g, "/");

/** A real Python with fastapi and uvicorn, or undefined. The Windows Store stub fails the import, so it counts as "none". */
function findPython(): string | undefined {
  for (const exe of process.platform === "win32" ? ["py", "python", "python3"] : ["python3", "python"]) {
    try {
      const r = spawnSync(exe, ["-c", "import fastapi, uvicorn"], { stdio: "ignore", timeout: 15000 });
      if (r.status === 0) return exe;
    } catch {
      /* not usable */
    }
  }
  return undefined;
}
const python = findPython();
const pythonIt = python ? it : it.skip;
const pythonSkipNote = "(skipped: no Python with fastapi and uvicorn on this machine)";

const goOnPath = spawnSync("go", ["version"], { stdio: "ignore", timeout: 15000 }).status === 0;
const goInDocker = !goOnPath && process.env.BACKSTACK_GO_DOCKER === "1";
const goIt = goOnPath || goInDocker ? it : it.skip;
const goSkipNote = "(skipped: no go on PATH, and BACKSTACK_GO_DOCKER is not 1)";

type Launch = { command: string; timeoutMs?: number; cleanup?: () => void };

/** How to start a Go solution: the local go, or the same command in a container that reaches this machine's Postgres. */
function goLaunch(dir: string, port: number, env: Record<string, string>): Launch {
  if (!goInDocker) return { command: "go run .", timeoutMs: 180000 };
  const name = `bs-go-${port}`;
  const database = env.DATABASE_URL?.replace(/@(localhost|127\.0\.0\.1)(?=[:/])/, "@host.docker.internal");
  return {
    command: [
      `docker run --rm --name ${name} -p ${port}:${port} -e PORT=${port}`,
      database ? `-e DATABASE_URL="${database}"` : "",
      `-v "${dir}:/app" -v bs-go-mod:/go/pkg/mod -w /app golang:1.24-alpine go run .`,
    ].join(" "),
    timeoutMs: 180000,
    // Killing the docker command does not always stop the container.
    cleanup: () => void spawnSync("docker", ["rm", "-f", name], { stdio: "ignore", timeout: 30000 }),
  };
}

async function check(slug: string, cmd: string | ((port: number, env: Record<string, string>) => Launch), cwd: string, env: Record<string, string> = {}) {
  const challenge = getChallenge(slug);
  if (!challenge) throw new Error(`no challenge ${slug}`);
  // Like the command does: a database challenge gets a freshly prepared Lab database, and the server is told its address.
  let sql: ReturnType<typeof sqlTransport> | undefined;
  const serverEnv = { ...env };
  if (challenge.needsDatabase) {
    const url = await ensureLocalDb("backstack_lab_test");
    await prepareLabDb(url, challenge.setupSql!);
    sql = sqlTransport(url);
    serverEnv.DATABASE_URL = url;
  }
  const port = await freePort();
  const launch: Launch = typeof cmd === "string" ? { command: cmd } : cmd(port, serverEnv);
  try {
    const server = await startServer(launch.command, { cwd, env: serverEnv, port, ...(launch.timeoutMs ? { timeoutMs: launch.timeoutMs } : {}) });
    try {
      return await runChallenge(challenge, { http: httpTransport(server.baseUrl), ...(sql ? { sql } : {}) });
    } finally {
      await server.stop();
    }
  } finally {
    launch.cleanup?.();
  }
}

const failing = (r: Awaited<ReturnType<typeof check>>) => r.checks.find((c) => !c.ok);

describe("reference solutions pass", () => {
  for (const slug of [
    "01-health-check",
    "02-echo-json",
    "03-validate-input",
    "04-todo-crud",
    "05-persist-notes",
    "06-protected-notes",
    "07-admin-and-paging",
  ]) {
    it(`${slug} (Node)`, async () => {
      const r = await check(slug, "npx tsx server.ts", solution(slug, "node"));
      expect(failing(r)).toBeUndefined();
      expect(r.passed).toBe(true);
    }, 60000);

    pythonIt(`${slug} (Python) ${python ? "" : pythonSkipNote}`, async () => {
      const r = await check(slug, `${python} main.py`, solution(slug, "python"));
      expect(failing(r)).toBeUndefined();
      expect(r.passed).toBe(true);
    }, 60000);

    goIt(`${slug} (Go) ${goOnPath || goInDocker ? "" : goSkipNote}`, async () => {
      const dir = solution(slug, "go");
      const r = await check(slug, (port, env) => goLaunch(dir, port, env), dir);
      expect(failing(r)).toBeUndefined();
      expect(r.passed).toBe(true);
    }, 240000);
  }
});

describe("broken servers fail on the right check", () => {
  it("01 answering /health with the wrong body", async () => {
    const r = await check("01-health-check", `node ${broken("01-wrong-health-body.mjs")}`, challengesDir);
    expect(r.passed).toBe(false);
    expect(failing(r)).toMatchObject({
      name: "GET /health answers 200 with ok",
      message: 'GET /health: "status" should be "ok", got "up"',
    });
  });

  it("03 accepting an empty title", async () => {
    const r = await check("03-validate-input", `node ${broken("03-accepts-anything.mjs")}`, challengesDir);
    expect(r.passed).toBe(false);
    expect(failing(r)).toMatchObject({
      name: "An empty title is refused with an error message",
      message: expect.stringContaining('POST /todos should answer 400 or 422, got 201 (sent {"title":""})'),
    });
  });

  it("03 passes when bad bodies answer 422 (FastAPI default status)", async () => {
    const r = await check("03-validate-input", `node ${broken("03-fastapi-default-422.mjs")}`, challengesDir);
    expect(failing(r)).toBeUndefined();
    expect(r.passed).toBe(true);
  });

  it("03 with a bare FastAPI {detail} 422 fails only on the missing error message", async () => {
    const r = await check("03-validate-input", `node ${broken("03-fastapi-default-422.mjs")}`, challengesDir, { WITH_ERROR: "0" });
    expect(failing(r)).toMatchObject({
      name: "An empty title is refused with an error message",
      message: expect.stringContaining('"error" should be a string'),
    });
    expect(r.checks.filter((c) => !c.ok && !c.message.startsWith("skipped")).length).toBe(1);
  });

  it("04 answering create with 200", async () => {
    const r = await check("04-todo-crud", `node ${broken("04-loose-todos.mjs")}`, challengesDir);
    expect(r.passed).toBe(false);
    expect(failing(r)).toMatchObject({
      name: "POST /todos creates a todo with 201",
      message: expect.stringContaining('POST /todos should answer 201, got 200 (sent {"title":"Buy milk"})'),
    });
  });

  it("04 letting a title in other letters through", async () => {
    const r = await check("04-todo-crud", `node ${broken("04-loose-todos.mjs")}`, challengesDir, { CREATE_STATUS: "201" });
    expect(failing(r)).toMatchObject({
      name: "The same title in other letters answers 409",
      message: expect.stringContaining('POST /todos should answer 409, got 201 (sent {"title":"buy MILK"})'),
    });
  });
});

describe("database challenges fail on the right check", () => {
  const GUARD =
    "Your server is saving to a different database than LAB_DATABASE_URL. Check for load_dotenv(override=True) or a database address written in the code.";
  const app = broken("db-notes-app.mjs");

  it("05 with a server that saves to another database stops at the first database check", async () => {
    const other = await ensureLocalDb("backstack_lab_other");
    await prepareLabDb(other, getChallenge("05-persist-notes")!.setupSql!);
    const r = await check("05-persist-notes", `node ${broken("05-other-database.mjs")}`, challengesDir, { OTHER_DATABASE_URL: other });
    expect(r.passed).toBe(false);
    expect(failing(r)).toMatchObject({ name: "Your server saves to the Lab database", message: GUARD });
    expect(r.checks.slice(2).every((c) => c.message.startsWith("skipped"))).toBe(true);
  }, 60000);

  it("06 answering another user's note fails at the 404 check", async () => {
    const r = await check("06-protected-notes", `node ${app}`, challengesDir, { LEAK: "1" });
    expect(failing(r)).toMatchObject({ name: "Another user's note answers 404", message: expect.stringContaining("should answer 404, got 200") });
  }, 60000);

  it("06 passes with the same server when it keeps users apart", async () => {
    const r = await check("06-protected-notes", `node ${app}`, challengesDir);
    expect(failing(r)).toBeUndefined();
  }, 60000);

  it("07 with a second page that repeats n2 fails the paging check", async () => {
    const r = await check("07-admin-and-paging", `node ${app}`, challengesDir, { PAGED: "1", REPEAT: "1" });
    expect(failing(r)).toMatchObject({
      name: "The next cursor answers the second page",
      message: expect.stringContaining('["n3","n4"], got ["n2","n3"]'),
    });
  }, 60000);

  it("07 passes with the same server when the pages do not repeat", async () => {
    const r = await check("07-admin-and-paging", `node ${app}`, challengesDir, { PAGED: "1" });
    expect(failing(r)).toBeUndefined();
  }, 60000);
});

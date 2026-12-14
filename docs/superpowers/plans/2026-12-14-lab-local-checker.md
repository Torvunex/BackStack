# Lab Part 1 (Challenges and Local Checker) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Learners open one of seven challenges on a new Lab page, run `npx backstack-lab check <slug>` in their project folder, and get a plain-words verdict on their running server. A full pass is saved to their account through a one-time computer link.

**Architecture:**
- Challenges are data, written once in a new workspace `packages/challenges` (`@backstack/challenges`). The same package holds a pure engine that runs a challenge's steps through an injected HTTP and SQL transport. The web pages, the API and the command all import it, and part 2's server checker will too.
- The command lives in `packages/lab-cli`, published as `backstack-lab`. It starts the learner's server, prepares the Lab database for 05–07, runs the engine, prints the results, stops the server, and saves passes to the API with a device token. It is bundled with esbuild, so the published package doesn't depend on the monorepo.
- The API gets three tables (`lab_link_codes`, `lab_devices`, `lab_passes`) and `/api/v1/lab/*` routes. The web gets `/lab`, `/lab/[slug]` and `/lab/link`, a live sidebar link, and challenge links in the track lessons.

**Tech Stack:** Node 24 monorepo (npm workspaces), TypeScript, Zod 4, Express 5 + Drizzle + Postgres, Next.js 16.5 App Router + React 19.3 + Tailwind v4, Vitest 5 (Node environment, `renderToStaticMarkup`, no jsdom), `pg`, esbuild (new, dev only, in `packages/lab-cli`).

**Spec:** `docs/superpowers/specs/2026-12-14-lab-local-checker-design.md`. The spec's "my call" lines are binding.

## Global Constraints

- **Never report a correct server as failing.**
  - Checks follow the lesson code exactly and nothing stricter.
  - Extra keys in a body are allowed and key order is ignored.
  - A validation failure may be `400` or `422`, because FastAPI's default is `422` and the lessons change it to `400`.
  - When in doubt, accept.
- **Every failed check names what was sent, what was expected and what came back,** in one line, for example `GET /nope should answer 404, got 200`.
- **Never touch the learner's own database.**
  - The DB challenges (05–07) use only `LAB_DATABASE_URL`.
  - They refuse when it names the same database as `DATABASE_URL`.
  - The first time a database is erased, the learner must type `yes` after seeing its name and host. The answer is remembered for that database only.
  - The server must be proven to be writing to the Lab database before any check counts.
- **Always stop the server** the checker started, on success, failure, timeout, Ctrl+C or a crash. On Windows, kill the whole process tree (`taskkill /pid <pid> /T /F`).
- **The seven challenges, their slugs and their lessons:**

  | Slug | After lesson | Help |
  |---|---|---|
  | `01-health-check` | track 04 | starter |
  | `02-echo-json` | track 07 | starter |
  | `03-validate-input` | track 07 | hints |
  | `04-todo-crud` | track 07 | hints |
  | `05-persist-notes` | track 09 | hints |
  | `06-protected-notes` | track 11 | own |
  | `07-admin-and-paging` | track 17 | own |

- **Start command,** first match wins:
  1. `--start "<cmd>"`
  2. the `start` script in `package.json` (`npm start`)
  3. `server.ts` → `npx tsx server.ts`, with `--env-file=.env` added when `.env` exists
  4. `main.py` → the `.venv` Python (`.venv\Scripts\python.exe` on Windows, `.venv/bin/python` elsewhere), else `py` on Windows or `python3`, falling back to `python`

  The chosen command is always printed.
- **Readiness:** poll `GET /health` on the chosen port every 250 ms for up to 20 s. Any HTTP answer counts as ready. On a timeout, say so, suggest `PORT`, and show the server's last 20 output lines.
- **Package names:** npm `backstack-lab` (bin `backstack-lab`), declaring `"engines": { "node": ">=20" }`. The API base is `https://back-stack.vercel.app` by default, overridden by `BACKSTACK_API_URL`.
- **Linking:**
  - The user code is 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, shown as `XXXX-XXXX`. It works once and expires after 10 minutes.
  - The command polls every 2 s.
  - Device tokens are 32 random bytes in hex, stored as sha256 (`hashToken` in `apps/api/src/auth/service.ts`).
  - One account may link many computers.
- **No XP and no streak change** for passes.
- **Python references** are tested only where a real Python with `fastapi` and `uvicorn` is installed. This machine has only the Windows Store stub, so those cases are skipped here and the report says so. The Node references always run.
- **Copy:** fixed web strings go in `apps/web/src/messages/en.json` under `lab.*`. Challenge text lives in the challenge files.
- **Files use LF line endings,** since the checkout has `core.autocrlf=true`.
- **Never** read, print or edit `.env`, `.env.neon` or `.claude/launch.json`.
- **Tests:**
  - Tests that need Postgres use only the local Docker database, and refuse a non-local host as `apps/api/vitest.setup.ts` does.
  - Lab DB tests use a separate local database `backstack_lab_test`, created by the test setup if missing.
- **Commands,** run from the repo root:
  - `npx vitest run <path>`
  - `npm test`
  - `npm run typecheck`
  - `npm run build -w @backstack/web`

## Review Focus

1. **A learner on Windows presses Ctrl+C mid-check.** The server they started must not keep running and keep the port busy. Test in Task 2: start a fixture server, abort the run, and the port is free within 2 s.
2. **A server that prints errors and exits at once,** for example a missing module or `DATABASE_URL is not set`, must not wait 20 s. Report "the server stopped before it answered" with its last output lines. Test in Task 2.
3. **The learner's server reads `.env` and ignores the Lab database** (`load_dotenv(override=True)` or a hard-coded URL). The run must stop before any wipe of their data counts, with the specific message. Test in Task 4 with a fixture server that writes to a second database.
4. **Python validation answers `422`,** because the learner skipped lesson 07's handler. 03–07 still pass on that point. Test in Task 3 with a fixture that answers `422`.
5. **A link code typed in lowercase, with or without the dash, or with spaces** still links. An expired or used code says so plainly. Tests in Task 5.

---

### Task 1: Challenge format and engine

**Files:**
- Create: `packages/challenges/package.json` (`@backstack/challenges`, private, `"type": "module"`, `"main": "src/index.ts"`, deps `zod`), `packages/challenges/tsconfig.json` (same as `packages/shared`), `packages/challenges/vitest.config.ts`
- Create: `packages/challenges/src/schema.ts`, `src/template.ts`, `src/engine.ts`, `src/index.ts`
- Test: `packages/challenges/src/engine.test.ts`, `src/schema.test.ts`

**Interfaces:**
- Produces:
  - `challengeSchema` (Zod) and the type `Challenge`:
    ```ts
    type Challenge = {
      slug: string; version: number; title: string; lesson: { slug: string; title: string };
      help: "starter" | "hints" | "own";
      summary: string;                       // 1–3 sentences, plain text
      needsDatabase: boolean;
      setupSql?: string;                     // run on the Lab DB before the steps (05–07)
      starter?: { node: string; python: string };   // help === "starter" only
      hints?: string[];                      // help === "hints" only, 2–3 items
      steps: Step[];
    };
    type Step =
      | { kind: "http"; name: string; request: { method: string; path: string; headers?: Record<string,string>; body?: unknown; rawBody?: string };
          expect: { status: number | number[]; body?: BodyCheck[]; emptyBody?: true }; save?: Record<string, string> }
      | { kind: "sql"; name: string; sql: string; params?: string[]; expectRows?: number };
    type BodyCheck =
      | { path: string; equals: unknown }      // deep equal; objects are compared as a subset (extra keys allowed)
      | { path: string; type: "string" | "number" | "boolean" | "array" | "object" | "null" }
      | { path: string; length: number }
      | { path: string; pluck: string; equals: unknown[] };  // array at path, map each item to item[pluck]
    ```
    Paths are dot paths with numeric indexes (`items.0.text`), and `""` means the whole body. `save` maps a variable name to a path. `{{name}}` in a request path, header value, string body leaf or SQL param is replaced by a saved value. `{{rand}}` is a per-run random lowercase string of 8 characters, for unique emails.
  - `runChallenge(ch: Challenge, t: Transport, opts?: { signal?: AbortSignal }): Promise<RunResult>`
    - `Transport = { http(req: { method: string; path: string; headers: Record<string,string>; body?: string }): Promise<{ status: number; headers: Record<string,string>; text: string }>; sql?(q: string, params: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }`
    - `RunResult = { checks: { name: string; ok: boolean; message: string }[]; passed: boolean }`
    - Steps run in order. The first failing step stops the run, because later steps depend on it. The remaining steps are reported with `ok: false` and the message `"skipped: an earlier check failed"`.
  - `describeRequest(method, path)` returns `"GET /nope"`, for messages.

- [ ] **Step 1: Write the failing tests** with a fake transport:
  - `passes when status and body match`: `{status:200, text:'{"status":"ok","extra":1}'}` against `equals {status:"ok"}` at `""` → ok.
  - `status list accepts either`: an expected `[400,422]`, given `422` → ok.
  - `message names request, expectation and result`: a 200 answer when 404 was expected gives the message `GET /nope should answer 404, got 200`.
  - `body mismatch message`: `POST /todos: "title" should be "Buy milk", got "buy milk"`. Non-JSON text where JSON is expected gives `... should answer JSON, got: <first 80 chars>`.
  - `saves and substitutes`: step 1 saves `id` from `id`, and step 2's path `/todos/{{id}}` is called as `/todos/7`.
  - `pluck equals compares in order`.
  - `emptyBody fails on a non-empty 204 body`.
  - `stops at first failure and marks the rest skipped`.
  - `sql step uses transport.sql and expectRows`.
  - `a transport error (ECONNREFUSED) fails the step with "the server stopped answering"`.
  - `schema: starter required iff help is starter; hints (2–3) iff help is hints; setupSql iff needsDatabase`.
- [ ] **Step 2: Run them.** `npx vitest run packages/challenges`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `schema.ts`, `template.ts` and `engine.ts`.
  - The engine sends JSON bodies with `content-type: application/json`; `rawBody` is sent verbatim with that content type.
  - Header names are compared lowercased.
- [ ] **Step 4: Run them.** Expected: PASS. Then run `npm run typecheck`.
- [ ] **Step 5: Commit** `feat(challenges): challenge format and engine`.

### Task 2: Starting and stopping the learner's server

**Files:**
- Create: `packages/lab-cli/package.json` (`name: "backstack-lab"`, `bin: { "backstack-lab": "dist/cli.js" }`, `engines.node: ">=20"`, `files: ["dist"]`, deps `pg`, devDeps `esbuild`, `@types/pg`), `packages/lab-cli/tsconfig.json`, `packages/lab-cli/vitest.config.ts`
- Create: `packages/lab-cli/src/server.ts`, `src/httpTransport.ts`
- Test: `packages/lab-cli/src/server.test.ts`, with fixtures in `packages/lab-cli/test/fixtures/` (`ok-server/server.mjs`, `crash-server/server.mjs`, `slow-server/server.mjs`)

**Interfaces:**
- Produces:
  - `detectStart(dir: string, opts: { start?: string; platform?: NodeJS.Platform; exists?: (p: string) => boolean; readJson?: (p: string) => unknown }): { command: string; how: string } | { error: string }`. `how` is a short reason, for example `"server.ts with .env (lesson 08)"`. The `error` text lists what was looked for and shows `--start "node server.js"`.
  - `freePort(): Promise<number>`
  - `startServer(cmd: string, opts: { cwd: string; env: Record<string,string>; port: number; timeoutMs?: number; signal?: AbortSignal }): Promise<RunningServer>`. `RunningServer = { stop(): Promise<void>; output(): string[] }`. It rejects with `ServerStartError { reason: "exited" | "timeout"; lastLines: string[] }`.
  - `httpTransport(baseUrl: string): Transport["http"]`. Each request has a 5 s timeout and no redirects followed.

- [ ] **Step 1: Write the failing tests.**
  - `detectStart` table: `--start` wins; `package.json` with `scripts.start` gives `npm start`; `server.ts` without `.env` gives `npx tsx server.ts`; with `.env` it gives `npx tsx --env-file=.env server.ts`; `main.py` with `.venv` on win32 gives `.venv\Scripts\python.exe main.py`, and on linux `.venv/bin/python main.py`; `main.py` without `.venv` on win32 gives `py main.py`; an empty folder gives an `error` containing `--start`.
  - `startServer` with `ok-server` (reads `PORT`, answers `/health`) resolves; `stop()` frees the port.
  - `crash-server` (prints `boom` and exits 1) rejects with `reason: "exited"` within 3 s, and `lastLines` contains `boom` (Review Focus 2).
  - `slow-server` never listens. With `timeoutMs: 1500` it rejects with `"timeout"`, and the process is gone afterwards.
  - Aborting the `signal` while running stops the server and frees the port within 2 s (Review Focus 1).
- [ ] **Step 2: Run.** `npx vitest run packages/lab-cli`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Spawn with `shell: true` so `npm` and `npx` resolve on Windows.
  - `PORT` goes in `env`.
  - Keep the last 20 output lines from stdout and stderr.
  - `stop()` runs `taskkill /pid <pid> /T /F` on win32, and elsewhere sends SIGTERM to the process group (`detached: true`, `process.kill(-pid)`), then SIGKILL after 2 s.
- [ ] **Step 4: Run.** Expected: PASS on this Windows machine.
- [ ] **Step 5: Commit** `feat(lab-cli): start, wait for and stop the learner's server`.

### Task 3: Challenges 01–04 with reference solutions

**Files:**
- Create: `packages/challenges/src/challenges/01-health-check.ts` through `04-todo-crud.ts`, and `src/challenges/index.ts` (`challenges: Challenge[]` in order, plus `getChallenge(slug): Challenge | undefined`)
- Create: reference solutions in `packages/challenges/solutions/<slug>/node/server.ts` and `solutions/<slug>/python/main.py`, following the lesson code they come after (04 → track 04, 02–04 → track 07, Node with Express and zod, Python with FastAPI)
- Create: `packages/challenges/test/broken/` with small Node servers for the failure tests
- Test: `packages/challenges/src/challenges/challenges.test.ts`, `packages/lab-cli/src/reference.test.ts`

**Interfaces:**
- Consumes: Task 1 engine and types, Task 2 `startServer`, `freePort` and `httpTransport`.
- Produces: `challenges`, `getChallenge`, exported from `@backstack/challenges`.

What each challenge checks. These come from the lessons and the statements say them word for word.
- **01-health-check:** `GET /health` → 200, body `{status:"ok"}`. `GET /no-such-path-{{rand}}` → 404 (any body). Starter: lesson 04's server with the route body as a `// TODO` (`# TODO` in Python).
- **02-echo-json:** `POST /echo` with `{"name":"Asha","tags":["a","b"],"n":3,"nested":{"ok":true}}` → 200 and the same body (`equals` at `""`). `GET /health` still works. Starter: a server with `express.json()` and an empty `/echo` route.
- **03-validate-input:** `POST /todos`:
  - `{"title":"Buy milk"}` → 200 or 201, with `title` equal to `"Buy milk"` and a numeric `id`;
  - `{"title":""}` → 400 or 422, with `error` a string;
  - `{}` → 400 or 422;
  - `{"title":` followed by 201 `x`s and `}` → 400 or 422;
  - rawBody `{"title":` (broken JSON) → 400 or 422.

  The `error` key is required only for `{"title":""}`, because FastAPI's default 422 has `detail` (Review Focus 4: the 422 statuses pass; the `error` check applies only where lesson 06 itself sends `error`). Hints: 3, from lessons 06 and 07.
- **04-todo-crud:**
  - create `"Buy milk"` → 201, save `id`;
  - create `"buy MILK"` → 409;
  - `GET /todos` → an array containing the todo;
  - `GET /todos/{{id}}` → 200;
  - `PATCH /todos/{{id}}` `{"done":true}` → 200 with `done` true;
  - `GET /todos?done=true` → an array with length 1;
  - `GET /todos/999999` → 404;
  - `DELETE /todos/{{id}}` → 204, empty body;
  - `GET /todos/{{id}}` → 404;
  - unknown path → 404.

  Hints: 3.

- [ ] **Step 1: Write the failing tests.**
  - `challenges.test.ts`: every challenge parses with `challengeSchema`; slugs, order and help levels match the Global Constraints table; versions start at 1; every `lesson.slug` exists in `content/tracks/`.
  - `reference.test.ts`, for each of 01–04:
    - start the Node reference with `npx tsx server.ts` on a free port and run the engine: `passed === true`;
    - the same for the Python reference, run only when `python -c "import fastapi, uvicorn"` succeeds with a real interpreter, otherwise `it.skip` with the reason in the name;
    - broken servers fail on the right check: 01 answers `/health` with `{"status":"up"}`; 03 accepts `{"title":""}`; 04 answers create with 200 and lets `"buy MILK"` through. The failing check's name and message are asserted.
    - Also a 03 server that answers 422 with `{"detail":[...]}` for bad bodies still passes (Review Focus 4).
- [ ] **Step 2: Run.** `npx vitest run packages/challenges packages/lab-cli`. Expected: FAIL.
- [ ] **Step 3: Write the four challenge files and the references.** Add `express`, `zod` and `tsx` as devDependencies of `@backstack/challenges` at the versions the API uses.
- [ ] **Step 4: Run.** Expected: PASS, with Python cases skipped if no real Python is installed. Say so in the report.
- [ ] **Step 5: Commit** `feat(challenges): challenges 01 to 04 with reference solutions`.

### Task 4: Database challenges 05–07 and the Lab database guard

**Files:**
- Create: `packages/challenges/src/challenges/05-persist-notes.ts`, `06-protected-notes.ts`, `07-admin-and-paging.ts`, references in `solutions/05..07/{node,python}`
- Create: `packages/lab-cli/src/labDb.ts`
- Test: `packages/lab-cli/src/labDb.test.ts`, with additions to `packages/lab-cli/src/reference.test.ts`

**Interfaces:**
- Produces from `labDb.ts`:
  - `sameDatabase(a: string, b: string): boolean`: the same host (case-insensitive), port (default 5432) and database name, with credentials and query ignored.
  - `describeDb(url): string` gives `"<dbname> on <host>"`.
  - `prepareLabDb(url: string, setupSql: string): Promise<void>` drops every table in the `public` schema, then runs `setupSql`.
  - `sqlTransport(url): Transport["sql"]`.
  - `readLabDatabaseUrl(dir, env): { lab?: string; main?: string }` reads `LAB_DATABASE_URL` and `DATABASE_URL` from `env`, then from `dir/.env` (simple `KEY=value` lines). Values are never printed.
- Setup SQL, exactly the lessons' tables:
  - **05:** lesson 08's `notes (id serial primary key, text text not null)`.
  - **06:** lesson 09's `users`, `notes` (with `user_id`) and `sessions`, plus lesson 09's `created_at` column on `notes`.
  - **07:** everything in 06, plus lesson 15's `role` column, plus lesson 17's `password_resets`.

What each challenge checks. The first step of each confirms the server writes to the Lab database: create a note with text `lab-check-{{rand}}` through the server, then a `sql` step `select 1 from notes where text = $1` with `expectRows: 1`. On failure its message is `Your server is saving to a different database than LAB_DATABASE_URL. Check for load_dotenv(override=True) or a database address written in the code.`
- **05:**
  - `POST /notes {"text":"buy rice"}` → 201, `text` equal to `"buy rice"`, numeric `id`;
  - `{"text":""}` → 400 or 422;
  - `GET /notes` → an array containing `"buy rice"` (pluck `text`, which includes the check note);
  - `GET /health` → 200.
- **06:**
  - `POST /signup` `{email:"asha-{{rand}}@example.com", password:"correct-horse-1", name:"Asha"}` → 201, saving the email;
  - the same again → 409;
  - `POST /login` with a wrong password → 401;
  - login → 200, saving `token`, a string;
  - `GET /notes` without a header → 401;
  - with `Bearer nonsense` → 401;
  - `POST /notes` with the token → 201;
  - a second user signs up and logs in, then `GET /notes/{{id}}` on the first user's note → 404;
  - `GET /notes` for the second user → length 0.

  The DB-guard step runs after login and uses an authenticated `POST /notes`.
- **07:**
  - sign up and log in;
  - create 5 notes `n1`..`n5`;
  - `GET /notes?limit=2` → `items` length 2 and `next` a string;
  - follow `next` twice, collecting `items.*.text`, which equals `["n1","n2"]`, `["n3","n4"]`, `["n5"]` in order (the default sort is `created_at`), and the last `next` is `null`;
  - `GET /notes?sort=password` → 400 or 422;
  - `GET /admin/users` with no token → 401, and as a normal user → 403;
  - a `sql` step: `update users set role = 'admin' where email = $1`;
  - `GET /admin/users` → 200, an array where the first item has `role` equal to `"admin"`.

  The DB-guard check note is created *after* the paging steps, so it doesn't change the pages.

- [ ] **Step 1: Write the failing tests.**
  - `sameDatabase`: these are the same database: `postgresql://u:p@Host:5432/db?sslmode=require` vs `postgres://x@host/db`. These are not: a different database name, a different host, or port 5433.
  - `prepareLabDb` on `backstack_lab_test` leaves exactly the setup tables, run twice in a row.
  - `reference.test.ts` additions:
    - 05–07 Node references pass against `backstack_lab_test`, and Python too when available;
    - a fixture server for 05 that writes to a second local database `backstack_lab_other` fails at the first step with the guard message (Review Focus 3);
    - a 06 server that returns another user's note fails at the 404 check;
    - a 07 server whose second page repeats `n2` fails the paging check.
- [ ] **Step 2: Run.** `npx vitest run packages/lab-cli packages/challenges`. Expected: FAIL.
- [ ] **Step 3: Implement** `labDb.ts`, the three challenge files and the references.
  - The test setup creates `backstack_lab_test` and `backstack_lab_other` on the local Docker Postgres if missing.
  - It refuses a non-local host.
  - It reads the local URL from `process.env.DATABASE_URL`, like the API tests, and swaps the database name.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(challenges): database challenges 05 to 07 and the Lab database guard`.

### Task 5: API: linking computers and saving passes

**Files:**
- Modify: `apps/api/src/db/schema.ts`, `apps/api/src/app.ts` (mount `labRouter` at `/api/v1/lab`), `apps/api/package.json` (dep `@backstack/challenges`)
- Create: `apps/api/drizzle/0003_lab.sql` and its meta, via `npx drizzle-kit generate --name lab` in `apps/api`
- Create: `apps/api/src/lab/service.ts`, `apps/api/src/lab/routes.ts`
- Test: `apps/api/src/lab/lab.test.ts`

**Interfaces:**
- **Tables:**
  - `lab_link_codes`: `device_code_hash text pk`, `user_code text unique not null`, `user_id uuid null → users cascade`, `device_name text not null`, `expires_at timestamptz not null`, `created_at default now()`.
  - `lab_devices`: `id uuid pk default random`, `user_id uuid not null → users cascade`, `token_hash text unique not null`, `name text not null`, `created_at`, `last_used_at timestamptz null`.
  - `lab_passes`: `user_id → users cascade`, `challenge text`, `version integer not null`, `passed_at default now()`, `source text not null check in ('local')`, with primary key `(user_id, challenge)`.
- **Routes** (all JSON, under `/api/v1/lab`):
  - `POST /link/start`: no auth; body `{deviceName: string 1–60}`. Answers `201 {deviceCode, userCode: "XXXX-XXXX", expiresAt, interval: 2}`. Rate limit: 10 per hour per visitor (`rateLimitKey`). This differs from the spec's "at most 5 codes waiting per account": a code isn't tied to an account until it is confirmed, so the limit is per visitor. Confirm also refuses when the account already has 5 computers linked in the last hour.
  - `POST /link/token`: body `{deviceCode}`.
    - Pending → `202 {status:"pending"}`.
    - Confirmed → `200 {token}`. This creates the `lab_devices` row and deletes the code, so it works once.
    - Expired or unknown → `410 {error:"This code has expired. Run the command again."}`.
    - Rate limit: 60 per minute per visitor.
  - `POST /link/confirm`: cookie auth (`requireUser`); body `{userCode}`. The code is normalised (uppercase, spaces and dashes removed), so `abcd efgh` and `ABCD-EFGH` match.
    - Answers `200 {deviceName}`.
    - Unknown code → 404 `{error:"No computer is waiting with this code."}`.
    - Expired → 410.
    - Already confirmed → 409.
  - `GET /devices` (cookie): `{devices:[{id,name,createdAt,lastUsedAt}]}`.
  - `DELETE /devices/:id` (cookie, own devices only): 204, or 404 otherwise.
  - `POST /passes` (`Authorization: Bearer <device token>`): body `{challenge, version}`.
    - A challenge not in `@backstack/challenges` → 400.
    - The first pass → `201 {first:true}`. Later passes → `200 {first:false}`, updating `version` and `passed_at` only when the version is higher.
    - It updates `last_used_at`. Rate limit: 60 per minute per visitor. A bad token → 401 `{error:"This computer is no longer linked. Run the command again to link it."}`.
  - `GET /passes` (cookie): `{passes:[{challenge,version,passedAt}]}`.
- Produces for the web and the command: the shapes above, and `normalizeUserCode(s: string): string` in `service.ts`.

- [ ] **Step 1: Write the failing tests** in `lab.test.ts`, following `apps/api/src/tracks/tracks.test.ts` (truncate the new tables plus `users` in `beforeEach`):
  - the full link flow: start → token gives 202 → confirm as a signed-in user → token gives 200 with a token → token again gives 410;
  - confirm accepts `abcd efgh`-style input (Review Focus 5);
  - an expired code (set `expires_at` in the past) gives 410 on both confirm and token;
  - passes:
    - POST with the device token → 201 `{first:true}`; again → 200 `{first:false}`;
    - an unknown challenge → 400;
    - a bad token → 401;
    - GET `/passes` with the cookie lists it;
  - `DELETE /devices/:id` → 204, after which that token gets 401 on passes; another user's device id → 404;
  - routes without a cookie → 401 where they need one.
- [ ] **Step 2: Run.** `npx vitest run apps/api/src/lab`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema, migration, service and routes.
  - The user code comes from `crypto.randomInt` over the Global Constraints alphabet.
  - The device code is 32 random bytes in hex, stored hashed.
  - Run the migration locally with `npm run db:migrate -w @backstack/api` against Docker only.
- [ ] **Step 4: Run.** Expected: PASS. Then run `npm run typecheck`.
- [ ] **Step 5: Commit** `feat(api): Lab computer linking and saved passes`.

### Task 6: The `backstack-lab` command

**Files:**
- Create: `packages/lab-cli/src/cli.ts` (entry, argument parsing with `node:util` `parseArgs`), `src/check.ts`, `src/link.ts`, `src/config.ts` (token file), `src/output.ts`, `src/confirm.ts`, `packages/lab-cli/build.mjs` (esbuild: bundle `src/cli.ts` into `dist/cli.js`, platform node, target node20, `pg` external, shebang banner)
- Modify: `packages/lab-cli/package.json` (scripts `build`, `prepublishOnly: "npm run build"`, dep `@backstack/challenges` as a devDependency only, since it is bundled)
- Test: `packages/lab-cli/src/check.test.ts`, `src/link.test.ts`, `src/output.test.ts`

**Interfaces:**
- Consumes: Tasks 1–4 (`getChallenge`, `runChallenge`, `detectStart`, `startServer`, `freePort`, `httpTransport`, `readLabDatabaseUrl`, `sameDatabase`, `describeDb`, `prepareLabDb`, `sqlTransport`), and the Task 5 routes.
- **Commands:**
  - `check <slug> [--start "<cmd>"] [--no-save] [--dir <path>]`
  - `list`
  - `logout`
  - `--help`
- **Exit codes:** 0 all passed, 1 a check failed, 2 a setup problem (unknown slug, no start command, missing `LAB_DATABASE_URL`, the server didn't start, erase declined).
- **The token file:**
  - `~/.backstack-lab/config.json` holds `{ "token": "...", "apiUrl": "...", "erasedOk": ["<sha256 of host/port/db>"] }`.
  - It is written with mode 0600 where supported.
  - The token is used only when `apiUrl` matches the current API base.
- **`check` flow:**
  1. Unknown slug: list the valid ones and exit 2.
  2. `detectStart`, then print `Starting your server: <command> (<how>)`.
  3. DB challenges, before starting the server:
     - read the URLs;
     - if `lab` is missing, print how to make a Lab database and exit 2;
     - if `sameDatabase(lab, main)`, print `LAB_DATABASE_URL is the same database as DATABASE_URL...` and exit 2;
     - if the database isn't in `erasedOk`, ask: `This will erase everything in database <describeDb>. Type yes to continue:`. Anything but `yes` exits 2.
     - then `prepareLabDb`.
  4. `freePort`, then `startServer` with env `PORT` (and `DATABASE_URL=<lab>` for DB challenges) on top of `process.env`.
  5. `runChallenge`, printing each check as it finishes (`✓`/`✗` plus the message; plain `PASS`/`FAIL` when `NO_COLOR` is set or stdout isn't a TTY).
  6. Stop the server in `finally`. Ctrl+C (SIGINT) aborts the run and stops it.
  7. Print `N of M checks passed`.
  8. On a full pass, unless `--no-save`:
     - with a token, POST `/passes` and print `Saved to your account.`, or `First pass! Saved to your account.`;
     - without one, ask `Save this pass to your BackStack account? (Y/n)`. On yes, run the link flow and then save.
     - A save error never changes the exit code; it prints why. A 401 deletes the stored token and says the computer is no longer linked.
- **Link flow:**
  - POST `/link/start` with `deviceName = os.hostname()`.
  - Print `Open <base>/lab/link and enter the code XXXX-XXXX` (with a note that it expires in 10 minutes).
  - Poll `/link/token` every `interval` s until 200 or 410, or until Ctrl+C.

- [ ] **Step 1: Write the failing tests.**
  - `output.test.ts`: formatting with and without colour; the summary line.
  - `link.test.ts`: against a tiny local fake API (an `http.createServer` stub), the poll loop handles 202 → 202 → 200 and stores the token. A 410 stops with the expiry message.
  - `check.test.ts`, with the Task 3 Node reference for 01 in a temp folder copy and the fake API:
    - a full pass exits 0 and saves once;
    - `--no-save` doesn't call the API;
    - a broken server exits 1;
    - an unknown slug exits 2;
    - a DB challenge with no `LAB_DATABASE_URL` exits 2 before starting anything (assert no process was spawned);
    - `LAB_DATABASE_URL` equal to `DATABASE_URL` exits 2;
    - declining the erase prompt exits 2 and leaves the database untouched.
- [ ] **Step 2: Run.** `npx vitest run packages/lab-cli`. Expected: FAIL.
- [ ] **Step 3: Implement.** Then run `npm run build -w backstack-lab` and `node packages/lab-cli/dist/cli.js --help`.
- [ ] **Step 4: Run.** Expected: PASS. Then a manual smoke test against the local API on :4000 with `BACKSTACK_API_URL=http://localhost:4000` and a throwaway local account: run `check 01-health-check` on the reference, link, then check that `GET /api/v1/lab/passes` lists it. Record the output in the report.
- [ ] **Step 5: Commit** `feat(lab-cli): backstack-lab check, list and logout`.

### Task 7: The Lab on the website

**Files:**
- Create: `apps/web/src/app/lab/page.tsx`, `app/lab/[slug]/page.tsx`, `app/lab/link/page.tsx` (plus a client `LinkForm.tsx`), `apps/web/src/components/lab/` (`ChallengeList.tsx`, `ChallengeStatement.tsx`, `CommandBox.tsx` with a copy button, `Hints.tsx`, `Devices.tsx` with "Remove"), `apps/web/src/lib/lab.ts` (server fetchers `getLabPasses()` and `getLabDevices()` via `serverGet`, in the style of `lib/session.ts`)
- Modify:
  - `apps/web/src/components/sidebar/Sidebar.tsx`: Lab becomes `NavLink href="/lab"`, while Guides stays Soon.
  - `apps/web/src/components/track/ChallengeNote.tsx`: link each challenge to `/lab/<slug>`, with a heading `Lab challenge`.
  - `apps/web/src/messages/en.json`: `lab.*` keys; `track.challengeSoon` and `track.challengeLine` replaced; `home.labKicker` set to `"The Lab"` and `home.labLead` reworded to say it's open.
  - `apps/web/next.config.ts`: `transpilePackages` adds `@backstack/challenges`.
  - `apps/web/package.json`: dep `@backstack/challenges`.
  - `content/tracks/{04,07,08,09,11,17}-*/en.mdx`: each "Coming soon: …" section becomes `## Lab challenge` and links to `/lab/<slug>`, with the future tense ("When the Lab opens…") made present.
- Test: `apps/web/src/components/lab/lab.test.tsx`, plus updated `sidebar.test.tsx`, `track.test.tsx`, `landing.test.tsx` and `lib/content.test.ts`

**Interfaces:**
- Consumes: `challenges` and `getChallenge` from `@backstack/challenges`; Task 5 routes (`GET /api/v1/lab/passes` and `/devices`, `DELETE /devices/:id`, `POST /link/confirm`, the last two through `apiRequest`).
- **Pages:**
  - `/lab`, `/lab/[slug]` and `/lab/link` need sign-in, gated like `app/learn/track/[slug]/page.tsx` (redirect to login with `next`). An unknown slug gives `notFound()`.
  - **`/lab`:**
    - an intro paragraph;
    - "How it works" in 3 short steps (install nothing: the command runs with `npx`; for 05–07, make a Lab database);
    - the 7 challenges in order, each with its title, "After lesson: <lesson title>" (linking to `/learn/track/<lesson slug>`), help level and "Passed" if passed;
    - a "Linked computers" section (`Devices`) when there are any.
  - **`/lab/[slug]`:**
    - title, summary, help level;
    - for DB challenges, a "Lab database" box saying how to make one in Neon, the `LAB_DATABASE_URL=` line for `.env`, the warning that it gets erased, and the setup SQL in a code block;
    - "What is checked": one line per step, made from the data (`POST /todos {"title":""} → 400 or 422`; sql steps shown as "BackStack checks the Lab database");
    - starter code (Node and Python tabs, following the track's language choice via `getTrack()` when set) or `Hints` (each hidden behind "Show hint") or nothing;
    - `CommandBox` with `npx backstack-lab check <slug>`;
    - "Passed on <date>" when passed.
  - **`/lab/link`:**
    - a code input (accepts lowercase, spaces and the dash) and a Confirm button;
    - on success, `Linked "<deviceName>". Go back to your terminal.`;
    - errors show the API's message;
    - when signed out, redirect to login with `next=/lab/link`.
  - When the API is unavailable, the pages still render the challenges and say saved passes couldn't be loaded.

- [ ] **Step 1: Write the failing tests** (`renderToStaticMarkup` of the components with props):
  - the list shows 7 rows in order, with "Passed" only for passed slugs;
  - the statement renders a step line `GET /health → 200`, the command box text `npx backstack-lab check 01-health-check`, starter code for 01, hint buttons and no hint text in the markup until shown for 03, and the Lab database box only for 05–07;
  - `ChallengeNote` links to `/lab/01-health-check`;
  - the sidebar has 1 "Soon" and an `/lab` link;
  - `content.test.ts`: no track lesson contains "Coming soon" or "When the Lab opens", and every `challenges:` slug in the frontmatter exists in `@backstack/challenges`.
- [ ] **Step 2: Run.** `npx vitest run apps/web/src`. Expected: FAIL.
- [ ] **Step 3: Implement.** Reuse the site tokens, `Button` and the existing code-block styling. Look at `app/learn/track/[slug]/page.tsx` for the gating and the layout.
- [ ] **Step 4: Run** the web tests, `npm run typecheck` and `npm run build -w @backstack/web`. Expected: PASS and a successful build.
- [ ] **Step 5: Commit** `feat(web): the Lab pages, computer linking and challenge links in lessons`.

### Task 8: Whole check and release notes

**Files:**
- Modify: `docs/deploy.md`: a "Lab release" section with these steps:
  1. Run migration `0003_lab` on Neon (direct URL) before merging.
  2. After the Render deploy, check that `POST https://backstack.onrender.com/api/v1/lab/link/token` with `{}` answers 400 JSON.
  3. Publish `backstack-lab` from `packages/lab-cli` with `npm publish` from the owner's npm account (`npm run build` runs first).
  4. Smoke test `npx backstack-lab@latest list`.
- Create: `packages/lab-cli/README.md` (usage for learners: the three commands, `LAB_DATABASE_URL`, privacy: what is sent, which is only the challenge slug, its version and the computer name).

- [ ] **Step 1:** Run `npm test`, `npm run typecheck` and `npm run build -w @backstack/web`. Expected: all pass.
- [ ] **Step 2: Browser check** on the local preview (`api` and `web` from `.claude/launch.json` via `preview_start`, a throwaway local account):
  - `/lab` lists 7 challenges; the sidebar Lab link works;
  - `/lab/05-persist-notes` shows the Lab database box;
  - `/lab/link` with a code from `BACKSTACK_API_URL=http://localhost:4000 node packages/lab-cli/dist/cli.js check 01-health-check --dir packages/challenges/solutions/01-health-check/node` links, and the challenge shows "Passed";
  - "Remove" on the device makes the next save say the computer is no longer linked;
  - at 375 px there is no horizontal scroll; light and dark both look right;
  - the console has no errors.
- [ ] **Step 3: Commit** `docs: Lab release steps and the backstack-lab readme`.

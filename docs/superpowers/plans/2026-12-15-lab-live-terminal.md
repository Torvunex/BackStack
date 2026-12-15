# Lab Live Terminal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A challenge page in the Lab shows a terminal window, connected to the learner's linked computer, in which the checks appear live while `npx backstack-lab check <slug>` runs.

**Architecture:**
- The challenge runner reports each check as it finishes (`onCheck`).
- The CLI, when the computer is already linked, writes the run's state to a new API route after every check. Writes are best effort and never slow or break a check.
- The API keeps one row per (user, challenge) in a new `lab_runs` table.
- The challenge page polls a read route and shows the state in a three-pane sliding window: Run it, Running, Result.

**Tech Stack:** Express 5 + Drizzle + Postgres + zod (apps/api), Node CLI (packages/lab-cli), the shared engine (packages/challenges), Next.js 16.5 App Router + React 19.3 + Tailwind v4 (apps/web). Vitest everywhere; web tests are Node-only (`renderToStaticMarkup` and pure functions, no jsdom).

**Spec:** `docs/superpowers/specs/2026-12-15-lab-live-terminal-design.md`

## Global Constraints

- **Best effort.** A failing, slow or missing live connection never changes a check's result, its exit code, or its printed output, and adds no more than one 3 second wait at the end of a run.
- **Privacy.** Only check `name`, `ok` and `message` are sent. No code, files or server logs. `message` is cut to 300 characters.
- **Honest wording.** A computer is "linked", never "online". Example check lists are labelled "Example".
- **`--no-save` and unlinked computers send nothing** to `/lab/runs`.
- **Old and new mix.** The API change is additive and old CLIs keep working. A new CLI against an old API ignores the 404 silently.
- **Tests never touch a real database.** API tests use the local Docker Postgres only. Never run a migration against Neon or any non-local `DATABASE_URL`. The owner applies `0004` to production and publishes the CLI.
- **No new dependencies.**
- **Web copy** lives in `apps/web/src/messages/en.json` under `lab.live.*`; no hard-coded English in components.
- **Accessibility.** The window is not a live terminal; it is a status display. Keyboard focus stays visible, reduced motion swaps panes instantly, hidden panes are `inert`, and one `role="status"` line announces progress.

## Review Focus

1. **A run abandoned mid-way** (Ctrl+C, closed terminal). A `running` row older than 2 minutes is read as `stopped`, and the page does not show it as running. → Task 2 test `a running row not updated for 2 minutes reads as stopped`, Task 4 `paneFor` tests.
2. **New CLI against an old or sleeping API** (404, 401, 500, or no answer). The check finishes normally and the CLI stops sending after the first failure. → Task 3 tests.
3. **Odd or long check messages.** Over 300 characters is cut, not rejected, and never breaks the page. → Task 2 test.
4. **Opening the page after an old run, or mid-run.** An old finished run is not shown as a fresh result. A tab that was hidden catches up on becoming visible. → Task 4 `paneFor` and `pollDelay` tests.
5. **Re-running after a pass.** The run row is overwritten, but the saved pass and the Passed tag stay. → Task 2 test `runs never touch passes`.

---

## File Structure

| File | Responsibility |
|---|---|
| `packages/challenges/src/engine.ts` | `runChallenge` gets `onCheck` |
| `apps/api/src/db/schema.ts`, `apps/api/drizzle/0004_lab_runs.sql` (+ meta) | `lab_runs` table |
| `apps/api/src/lab/service.ts` | `deviceForToken`, `saveRun`, `getRun` |
| `apps/api/src/lab/routes.ts`, `apps/api/src/app.ts` | `PUT` and `GET /api/v1/lab/runs/:challenge`, rate limit |
| `packages/lab-cli/src/liveRun.ts` (new) | best-effort run reporter |
| `packages/lab-cli/src/check.ts`, `fakeApi.ts`, `package.json` | wire the reporter, test double, version |
| `apps/web/src/components/lab/liveRun.ts` (new) | pure logic: panes, rows, poll timing |
| `apps/web/src/components/lab/LiveTerminal.tsx` (new) | the sliding window and polling |
| `apps/web/src/components/lab/ChallengeStatement.tsx`, `apps/web/src/app/(site)/lab/[slug]/page.tsx`, `apps/web/src/lib/lab.ts`, `apps/web/src/messages/en.json` | data and wiring |

---

### Task 1: The runner reports each check

**Files:**
- Modify: `packages/challenges/src/engine.ts`
- Test: `packages/challenges/src/engine.test.ts`

**Interfaces:**
- Produces: `type CheckResult = RunResult["checks"][number]` (exported from `engine.ts` and `index.ts`); `runChallenge(ch, t, opts: { signal?: AbortSignal; onCheck?: (check: CheckResult, index: number, total: number) => void })`. `onCheck` is called once per step, in step order, right after that step's result is known, including skipped steps. A throwing `onCheck` must not break the run.

- [ ] **Step 1: Write the failing tests** in `engine.test.ts`, using a challenge with at least three steps from `challenges` and a stub `Transport`:
  - `calls onCheck once per step in order with index and total` — collected `[name, index, total]` equals the challenge's step names, `0..n-1`, `n`.
  - `reports skipped steps after a failure` — with a transport that fails step 1, later calls have `ok: false` and a message starting `skipped`.
  - `a throwing onCheck does not stop the run` — the result still has all checks.
- [ ] **Step 2: Run** `npx vitest run packages/challenges/src/engine.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the option and the export. Wrap each `onCheck` call in try/catch.
- [ ] **Step 4: Run** the same file, then `npm run typecheck -w packages/challenges`. Expected: PASS, no type errors.
- [ ] **Step 5: Commit** `feat(challenges): report each check as it finishes`.

---

### Task 2: API — runs table and routes

**Files:**
- Modify: `apps/api/src/db/schema.ts`, `apps/api/src/lab/service.ts`, `apps/api/src/lab/routes.ts`, `apps/api/src/app.ts`
- Create: `apps/api/drizzle/0004_lab_runs.sql` and its `meta/` files (generated)
- Test: `apps/api/src/lab/lab.test.ts`

**Interfaces:**
- Consumes: `challenges` from `@backstack/challenges` (slug, `version`, `steps[].name`); existing `bearer`, `source`, `user` middleware in `routes.ts`.
- Produces:
  - Table `labRuns` (`lab_runs`): `userId` uuid FK users cascade, `challenge` text, `deviceId` uuid FK `lab_devices` cascade, `version` integer, `status` text with check in `('running','passed','failed','stopped')`, `checks` jsonb typed `RunCheck[]`, `startedAt`, `updatedAt` (timestamptz, default now), primary key (`userId`, `challenge`).
  - `type RunCheck = { name: string; ok: boolean; message: string }`, `type RunStatus = "running" | "passed" | "failed" | "stopped"` in `service.ts`.
  - `deviceForToken(db, token): Promise<{ userId: string; deviceId: string } | null>`; `userForDeviceToken` now calls it (behaviour unchanged, still sets `lastUsedAt`).
  - `saveRun(db, run: { userId; deviceId; challenge; version; status: RunStatus; checks: RunCheck[] }): Promise<void>` — upsert; `startedAt` is reset to now only when `status === "running"` and `checks` is empty (a run starting); otherwise kept.
  - `getRun(db, userId, challenge): Promise<{ status: RunStatus; checks: RunCheck[]; deviceName: string; startedAt: string; updatedAt: string } | null>` — a `running` row whose `updatedAt` is more than `RUN_STALE_MS = 120_000` old is returned with `status: "stopped"`.
  - Routes: `PUT /api/v1/lab/runs/:challenge` (device bearer token; 401 `NOT_LINKED` message as for passes; 400 `Invalid input`; 204 on success) and `GET /api/v1/lab/runs/:challenge` (session cookie; 404 for an unknown challenge; `200 { run: null | {…} }`). App option `labRunLimit` (default 60 per minute, per visitor, same `limiter` helper), passed as `runLimit`.
  - PUT body (zod): `{ version: int 1..current, status, checks: array max 30 of { name: string max 200, ok: boolean, message: string max 2000 → cut to 300 } }`, and `checks[i].name` must equal the challenge's `steps[i].name`, with `checks.length <= steps.length`.

- [ ] **Step 1: Write the failing tests** in `lab.test.ts` (add `labRunLimit: 1000` to `createApp`), reusing `signUp` and `linkDevice`. Each PUT uses `Authorization: Bearer <token>` and challenge `01-health-check`:
  - `PUT without a token is 401`; `PUT with an unknown challenge, a wrong step name, too many checks or a bad status is 400`.
  - `PUT then GET returns the run for its owner, with the device name` — `status`, `checks`, `deviceName: "My laptop"`.
  - `two PUTs leave one row` — `SELECT count(*) FROM lab_runs` is 1 and `checks` is the latest.
  - `a run starting resets startedAt, later updates keep it` — empty `running` PUT, wait, PUT one check; `startedAt` equal, `updatedAt` later; a new empty `running` PUT gives a later `startedAt`.
  - `GET is owner only` — another user's cookie gets `{ run: null }`; no cookie gets 401.
  - `a running row not updated for 2 minutes reads as stopped` — `UPDATE lab_runs SET updated_at = now() - interval '3 minutes'`.
  - `long messages are cut to 300 characters`.
  - `runs never touch passes` — save a pass with `savePass`, PUT a `running` run, `listPasses` unchanged.
  - `removing the device removes its run` (cascade).
- [ ] **Step 2: Run** `npx vitest run apps/api/src/lab/lab.test.ts`. Expected: new tests FAIL (the table does not exist yet).
- [ ] **Step 3: Add `labRuns` to `schema.ts`, then generate the migration:** `cd apps/api && npx drizzle-kit generate --name lab_runs`. Open the generated SQL and check it creates only `lab_runs` with both foreign keys.
- [ ] **Step 4: Apply it to the local Docker Postgres only** (the same way the existing test database is migrated; confirm `DATABASE_URL` is local before running anything). Expected: `lab_runs` exists.
- [ ] **Step 5: Implement** `deviceForToken`, `saveRun`, `getRun` in `service.ts`, the two routes in `routes.ts` (add `runLimit` to `LabRouterOpts`), and the `labRunLimit` option in `app.ts`.
- [ ] **Step 6: Run** the lab tests, then the whole API suite and `npm run typecheck -w apps/api`. Expected: all PASS.
- [ ] **Step 7: Commit** `feat(api): live run state for Lab challenges`.

---

### Task 3: CLI — report the run, quietly

**Files:**
- Create: `packages/lab-cli/src/liveRun.ts`, `packages/lab-cli/src/liveRun.test.ts`
- Modify: `packages/lab-cli/src/check.ts`, `packages/lab-cli/src/fakeApi.ts`, `packages/lab-cli/src/check.test.ts`, `packages/lab-cli/package.json` (version `0.2.0`)

**Interfaces:**
- Consumes: `runChallenge`'s `onCheck` (Task 1); `PUT /api/v1/lab/runs/:challenge` (Task 2); `tokenFor`, `readConfig` from `config.ts`.
- Produces:
  - `createRunReporter(opts: { apiBase: string; token: string; challenge: string; version: number; timeoutMs?: number /* default 3000 */ }): { update(status: "running" | "passed" | "failed" | "stopped", checks: { name: string; ok: boolean; message: string }[]): void; done(): Promise<void> }`.
  - `update` never throws and never waits; calls are sent one at a time in order and only the newest pending state is kept (older queued states are dropped). After the first failed request (any non-2xx or error) the reporter sends nothing more. `done()` resolves when the queue is empty.
  - `fakeApi({ runStatus?: number; runDelayMs?: number })` also records `PUT /api/v1/lab/runs/…` calls and exposes `runs()`.

- [ ] **Step 1: Write the failing reporter tests** (`liveRun.test.ts`, against `fakeApi`):
  - `sends the state with the bearer token` — body `{ version, status, checks }`, header `Bearer tok`.
  - `keeps order and drops superseded states` — five rapid `update`s end with the last state sent.
  - `stops after the first failure` — `runStatus: 404` then more `update`s: exactly one request seen.
  - `a hanging API only delays done() by the timeout` — `runDelayMs: 500`, `timeoutMs: 50`: `done()` resolves in under 400 ms.
  - `never throws when the API is unreachable`.
- [ ] **Step 2: Write the failing check tests** (`check.test.ts`, using `projectWithReference` and `setup({ token: true })`):
  - `a linked computer reports running, each check, then passed` — statuses in `runs()` order: `running` with `[]`, then growing check lists, last `passed`; and the `passed` call arrives after the `/passes` call.
  - `a failing run ends as failed` — using `brokenProject()`.
  - `no token: no run calls`; `--no-save: no run calls`.
  - `a broken API does not change the result` — `runStatus: 500`: exit code and printed lines equal those of a run with `runStatus` unset (compare `lines`).
- [ ] **Step 3: Run** `npx vitest run packages/lab-cli`. Expected: new tests FAIL.
- [ ] **Step 4: Implement** `liveRun.ts` and wire `runCheck`:
  - Create the reporter only when `tokenFor(readConfig(configDir), apiBase)` returns a token and `!args.noSave`.
  - Call `update("running", [])` just before `runChallenge`; pass `onCheck` that calls `update("running", checksSoFar)`.
  - After the result: on failure `update("failed", all)` straight away; on abort `update("stopped", ran)`; on a pass, call `update("passed", all)` only after `savePassSafely` has finished, so the page refreshes after the pass exists.
  - `await reporter.done()` before returning. The reporter does not use `deps.signal`, so a Ctrl+C can still deliver `stopped`.
- [ ] **Step 5: Bump** `packages/lab-cli/package.json` to `0.2.0`.
- [ ] **Step 6: Run** the CLI tests and `npm run typecheck -w packages/lab-cli`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(lab-cli): report each check to the Lab page while it runs`.

---

### Task 4: Web — the live window

**Files:**
- Create: `apps/web/src/components/lab/liveRun.ts`, `apps/web/src/components/lab/LiveTerminal.tsx`
- Modify: `apps/web/src/components/lab/ChallengeStatement.tsx`, `apps/web/src/app/(site)/lab/[slug]/page.tsx`, `apps/web/src/lib/lab.ts`, `apps/web/src/messages/en.json`, `docs/superpowers/specs/2026-12-15-lab-live-terminal-design.md` (one line, below)
- Test: `apps/web/src/components/lab/lab.test.tsx`, create `apps/web/src/components/lab/liveRun.test.ts`

**Interfaces:**
- Consumes: `GET /api/v1/lab/runs/:challenge` (Task 2); `getLabDevices` (existing); `WindowBar` from `@/components/landing/SlidingTerminal`; `CommandBox`; `apiRequest`.
- Produces (`liveRun.ts`, pure):
  - `type LiveRun = { status: "running" | "passed" | "failed" | "stopped"; checks: { name: string; ok: boolean; message: string }[]; deviceName: string; startedAt: string; updatedAt: string }`.
  - `type Pane = "run" | "running" | "result"`; `paneFor(run: LiveRun | null, now: number): Pane` — `running` while status is `running`; `result` when finished and `updatedAt` is within 10 minutes of `now`; otherwise `run`.
  - `type Row = { name: string; state: "pass" | "fail" | "skipped" | "pending"; message: string }`; `rowsFor(stepNames: string[], run: LiveRun | null): Row[]` — one row per step name; a check whose message starts `skipped` is `skipped`; steps without a check yet are `pending`.
  - `summaryFor(rows: Row[]): string` — `"3 of 5 checks passed"` (counts `pass` rows).
  - `pollDelay(run: LiveRun | null, visible: boolean): number | null` — `null` when not visible, `1000` while running, else `3000`.
- Produces: `getLabRun(slug: string): Promise<LiveRun | null>` in `lib/lab.ts` (server, `serverGet`, `null` on any non-ok). `LiveTerminal` props: `{ lang: Lang; slug: string; stepNames: string[]; command: string; deviceName: string | null; initialRun: LiveRun | null }`. `ChallengeStatement` gains `deviceName: string | null` and `initialRun: LiveRun | null`.
- **Spec line to add** under "Calls I made": `A finished run is shown as a result only for 10 minutes; after that the window goes back to the command, with a one-line "Last run" summary.`

- [ ] **Step 1: Write the failing pure tests** (`liveRun.test.ts`):
  - `paneFor`: null → `run`; running → `running`; `passed` 1 minute old → `result`; `failed` 11 minutes old → `run`; `stopped` 1 minute old → `result`; a `running` run whose `updatedAt` is old still returns `running` (the API already turned stale runs into `stopped`).
  - `rowsFor`: all pending for null; two checks done → `pass, pass, pending…`; skipped message → `skipped`.
  - `summaryFor` text; `pollDelay`: hidden → `null`, running → `1000`, finished or null → `3000`.
- [ ] **Step 2: Write the failing render tests** (`lab.test.tsx`, `renderToStaticMarkup`, existing `ch()` helper and `next/navigation` mock):
  - `ChallengeStatement without a linked computer` — contains the first-pass note and `Example`, does not contain `Linked:`.
  - `with a linked computer` — contains `Linked: Rafi's laptop`; the command box with `npx backstack-lab check 03-validate-input` is still present.
  - `with a running run` — step rows render with `PASS` or `FAIL` words (not colour only) and a pending row for unfinished steps; the status line reads like `2 of 5 checks passed`.
  - `with a recent passed run` — contains `5 of 5 checks passed`.
- [ ] **Step 3: Run** `npx vitest run apps/web/src/components/lab`. Expected: FAIL.
- [ ] **Step 4: Implement** `liveRun.ts` and add `lab.live.*` keys to `en.json` (linked line, first-pass note, Example label, waiting line, last-run line, pane titles, status announcement).
- [ ] **Step 5: Implement `LiveTerminal.tsx`** (client): `WindowBar title={"~/lab/" + slug}`; a track three panes wide, translated by `paneFor` (`transition-transform`, none under `motion-reduce`), inactive panes `inert`; the run pane holds `CommandBox` plus the linked line or first-pass note plus the labelled Example list; polling effect uses `pollDelay`, a `visibilitychange` listener, `apiRequest` GET and an `AbortController`, and does nothing when `deviceName` is null; when the run goes from `running` to `passed` call `router.refresh()` once. A single `role="status"` line carries the summary. Failed requests keep the last state and show nothing.
- [ ] **Step 6: Wire** `getLabRun` and `getLabDevices` into the challenge page (fetched in the existing `Promise.all`; first device name or `null`), pass both through `ChallengeStatement`, and replace its `CommandBox` block with `LiveTerminal`.
- [ ] **Step 7: Run** `npx vitest run apps/web` and `npm run typecheck -w apps/web` (ignore errors under `.next/` from stale generated types). Expected: PASS.
- [ ] **Step 8: Commit** `feat(web): live terminal window on Lab challenge pages`.

---

### Task 5: Check it end to end, locally

**Files:** none unless a fix is needed.

- [ ] **Step 1:** Start the local API against the Docker Postgres (never a remote database) and the web dev server (`preview_start` name `web`). Register a throwaway local user.
- [ ] **Step 2:** From a scratch folder, run `node packages/lab-cli/dist/cli.js check 01-health-check` (after `npm run build -w packages/lab-cli`) with `BACKSTACK_API_URL` and `BACKSTACK_WEB_URL` pointing at the local servers, in the folder with the sample server used for challenge 01. First run: link the computer in the browser, expect it not to be live.
- [ ] **Step 3:** Open `/lab/01-health-check`, run the command again, and watch the window slide from Run it to Running to Result, and the Passed tag appear. Also check: a failing server shows FAIL rows; Ctrl+C turns the run into stopped; reduced motion (emulate `prefers-reduced-motion`) swaps panes without sliding; 390 px wide has no sideways scroll; no console errors.
- [ ] **Step 3b:** Delete the throwaway local user.
- [ ] **Step 4:** `npm test`, `npm run typecheck`. Expected: all PASS.
- [ ] **Step 5:** Fix anything found and commit it as `fix(...)`. Then push `feat/lab-live` and open the pull request.

---

## Self-review notes

- **Spec coverage:** goals (live within about 2 s: 1 s polling; three panes; checks unchanged; honest wording) → Tasks 3–4; non-goals respected (no input, one row per challenge, no logs, no SSE); first run not live → Task 3 creates a reporter only with an existing token; stale runs, intervals, `--no-save` → Tasks 2–4; constraints (owner applies migration and publishes CLI) → Global Constraints.
- **Type consistency:** `RunCheck`/`LiveRun.checks` share the `{ name, ok, message }` shape; status union is the same in API, reporter and web; `onCheck` signature is used as defined in Task 1.

# Intermediate and Advanced Track Lessons Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Section 7 "Intermediate" (lessons 18–28) and Section 8 "Advanced" (lessons 29–39) to the end of the Node.js/Python track, written as lean step-by-step guides that continue the learner's notes API.

**Architecture:**
- Each lesson is one MDX file at `content/tracks/<slug>/en.mdx`. The loader in `apps/web/src/lib/tracks.ts` finds it on its own; there is no registry.
- Only one code change is needed: allow sections 7 and 8 in the schema, the section key map, the section list and the strings.
- Copy that hard-codes "17 lessons" is reworded so that it stops counting.

**Tech Stack:**
- MDX through next-mdx-remote, with the track components `<Code node>`, `<Code python>` and `<Only node|python>`.
- Zod frontmatter schema in `packages/shared`.
- Vitest in Node.
- The learner's project:
  - Node: Express 5, `pg`, zod, argon2, tsx, vitest and supertest.
  - Python: FastAPI, psycopg, pydantic and pytest.
  - Both: Neon Postgres for `.env` and `.env.test`, deployed on Render.

**Spec:** `docs/superpowers/specs/2026-12-20-intermediate-advanced-lessons-design.md`

## Global Constraints

- **Order and sections.** Section 7 has orders 18–28. Section 8 has orders 29–39. Orders must stay exactly 1..N with no gaps, and sections must never go down (`apps/web/src/lib/tracks.test.ts`). Lessons 1–17 are not touched.
- **Directory and slug match.** The directory name equals `slug`, which is `NN-kebab-title` exactly as in the task headings below.
- **Frontmatter:**
  - `slug`, `order` and `section`
  - `title: { en: "..." }`
  - `summary`: one sentence
  - `estimatedMinutes`: 10–25
  - `quiz`: 2–4 questions, each with `q`, `options`, a 0-based `answer` and `why`. Write it in the same YAML style as `content/tracks/16-versioning-your-api/en.mdx`.
  - optional `challenges`: leave it out, because no new Lab challenges are made.
- **Body layout, in this order:**
  1. `**Goal:** <one line>`. Required by the test.
  2. `## Steps`: a numbered list. Each step is at most two sentences, then a terminal command or a `<Code node>` block followed at once by its `<Code python>` block.
  3. `## Check it works`: `curl` or other commands, each with the output you should see.
  4. `## Try it`: 2–4 numbered tasks. The heading is required by the test, alone on its line.
- **Lean writing.** No essays. There is no "What the code does" section. A step that needs more explaining is split into two steps. Target at most 300 lines per file, including both languages.
- **Parity.** Every `<Code node>` block is followed by a `<Code python>` block (`findCodePairProblems`). Commands that are the same for both languages (curl, docker, git) sit outside the `Code` blocks. Language-only notes go in `<Only node>` or `<Only python>`.
- **Continuity.** Every lesson builds on the project as it stands after the lesson before it:
  - Node files: `server.ts`, `app.ts`, `config.ts`, `test-setup.ts`, `app.test.ts` and `run-sql.ts`.
  - Python files: `main.py`, `config.py`, `conftest.py` and `test_api.py`.
  - Numbered SQL files: `001_…sql` to `004_password_resets.sql`. Lesson 19 replaces running them by hand.
  - Name new code in the same style as the existing files (`requireLogin`, `current_user_id`, `HttpError`, `pool`, `connect()`).
  - Refer to earlier lessons as `T13`, `T19` and so on, as lessons 1–17 do.
- **Windows learners.** Commands must work in PowerShell 7 and bash. When the two differ, show both, with a "PowerShell:" line. Prefer `curl.exe` in the PowerShell lines.
- **Secrets.** Never show a real-looking secret. Use `PASTE_TOKEN_HERE` and `change-me` placeholders. Secrets stay in `.env`, `.env.test` and Render's environment settings.
- **Honest copy.** Never describe the Lab or an exam as built for these lessons. The `builtAsToday` patterns in `tracks.test.ts` must not match.
- **Libraries (Claude's calls):**
  - Redis client: `redis` for Node and `redis` for Python.
  - Background jobs: a hand-written worker on a Redis list (`LPUSH` and `BRPOP`) in both languages. RQ is not used, because its workers do not run on Windows. BullMQ and Celery get one line each, as what to use in production.
  - Uploads: `multer` for Node, and FastAPI `UploadFile` with `python-multipart`.
  - WebSockets: `ws` for Node, and FastAPI WebSocket for Python (`uvicorn[standard]`).
  - OpenAPI: a hand-written `openapi.json` plus `swagger-ui-express` for Node, and FastAPI's built-in `/docs` for Python.
  - OAuth: plain `fetch` or `httpx` against Google's endpoints, with no auth library.
- **Files** are written with LF line endings. The checkout has `core.autocrlf=true`.
- **Never** read, print or edit `.env`, `.env.neon` or `.claude/launch.json`.
- **Commands,** run from the repo root:
  - Track content tests: `npx vitest run apps/web/src/lib/tracks.test.ts`
  - Web tests: `npx vitest run apps/web/src`
  - All tests: `npm test`
  - Typecheck: `npm run typecheck`

## Review Focus

1. **The code in a lesson does not run when pasted into the learner's project.** That means a wrong import, a name that no earlier lesson defines, or a missing install command. Each lesson task has a "Run the snippets" step: build a scratch copy of the T17 project in the scratchpad and run the lesson's code there, for both languages, when the tools are installed. Anything that can't be run is listed in the ledger by name.
2. **A Windows learner pastes a bash-only command**, such as `export`, `\` line continuations or single-quoted JSON in `curl -d`. Every lesson task checks the command blocks against the Windows rule.
3. **Docker or Redis is not installed.** Lesson 18 starts with a "check it's installed" step (`docker --version`). Lesson 20 says how to run Redis from the T18 compose file, and on Render as a Key Value instance.
4. **The test database gets mixed up with the real one.** Any lesson that adds a table adds it through the T19 migrations runner, against both `.env` and `.env.test`, and keeps the T12 safety check.
5. **The track page breaks with 39 lessons.** Section headings 7 and 8 must render with their names, and the "{n} lessons" meta must show the real count. Task 1 owns these tests.

---

### Task 1: Allow sections 7 and 8, and stop hard-coding "17 lessons"

**Files:**
- Modify:
  - `packages/shared/src/track.ts`
  - `packages/shared/src/track.test.ts`
  - `apps/web/src/lib/trackCourse.ts`
  - `apps/web/src/lib/trackCourse.test.ts`
  - `apps/web/src/components/track/TrackSections.tsx`
  - `apps/web/src/components/track/track.test.tsx`
  - `apps/web/src/messages/en.json`
  - `content/foundation/00-welcome/en.mdx`

**Interfaces:**
- Produces:
  - `TrackLessonMeta.section: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8`
  - `SECTION_KEYS: Record<1|…|8, string>`
  - strings `track.section7 = "Intermediate"` and `track.section8 = "Advanced"`

- [ ] **Step 1: Write the failing tests**
  - In `packages/shared/src/track.test.ts`, change the line that rejects `section: 7` so that it accepts 7 and 8, and rejects 0 and 9:
    ```ts
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 7 }).success).toBe(true);
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 8 }).success).toBe(true);
    expect(trackLessonMetaSchema.safeParse({ ...valid, section: 9 }).success).toBe(false);
    ```
  - In `trackCourse.test.ts`, rename the test to `"has a key for each of the eight sections"` and expect `[1..8].map((n) => \`track.section${n}\`)`.
  - In `track.test.tsx`, add a `TrackSections` test with one lesson in section 7 and one in section 8. Expect the HTML to contain `"Section 7 · Intermediate"` and `"Section 8 · Advanced"`.
  - Add an `en.json` test in the same file: `en["track.chooseLead"]` does not match `/\d+ lessons/`.

- [ ] **Step 2: Run them and check they fail**
  Run: `npx vitest run packages/shared/src/track.test.ts apps/web/src/lib/trackCourse.test.ts apps/web/src/components/track/track.test.tsx`
  Expected: FAIL on section 7/8 acceptance, the eight keys, the section headings and the chooseLead copy.

- [ ] **Step 3: Implement**
  - Extend the zod union to 8 literals. Keep the union, not `int().min(1).max(8)`, so the type stays literal.
  - Extend `SECTION_KEYS` and `SECTIONS` to 8.
  - Add the two strings.
  - Update the doc comment `"under their six section headings"` to `"under their section headings"`.
  - Copy:
    - `track.chooseLead` = `"Same lessons in either language. You can switch any time and keep your progress."`
    - in `00-welcome`: `"Both teach the same lessons; only the code differs."`

- [ ] **Step 4: Run them and check they pass, then run the web suite**
  Run: `npx vitest run packages/shared/src apps/web/src` and `npm run typecheck`
  Expected: PASS, apart from the known stale `.next/` types.

- [ ] **Step 5: Commit** by path:
  `feat(track): allow sections 7 and 8; stop counting lessons in copy`

---

### Lesson tasks (Tasks 2–23)

Every lesson task uses the same five steps. Only the brief changes.

- [ ] **Step 1: Write `content/tracks/<slug>/en.mdx`** from the brief, following Global Constraints.
- [ ] **Step 2: Run the content tests**
  Run: `npx vitest run apps/web/src/lib/tracks.test.ts`
  Expected: PASS. The orders are gap-free, the file compiles as MDX, it has `**Goal:**` and `## Try it`, and its code is paired.
- [ ] **Step 3: Run the snippets** in a scratch T17-shaped project under the scratchpad, in both languages, with the brief's install command. Run each `## Check it works` command and compare its output with the lesson. Fix the lesson until they match. Record any part that can't run here, such as missing Docker or no Google credentials, in the ledger as `Task N: unverified: <what>`.
- [ ] **Step 4: Check the Windows rule and the lean rule.** Every command works in PowerShell 7 or has a PowerShell line. The file is at most 300 lines. No step has more than two sentences of prose.
- [ ] **Step 5: Commit** by path: `content(track): <NN> <title>`

The briefs list what the lesson builds. The implementer writes the steps.

#### Section 7, Intermediate

**Task 2: `18-run-your-api-in-docker`**, "Run your API in Docker"
- Steps: `docker --version`. Write a `Dockerfile` (Node: `node:22-slim`, `npm ci`, `CMD npx tsx server.ts`; Python: `python:3.12-slim`, `pip install -r requirements.txt`, `CMD uvicorn main:app --host 0.0.0.0 --port $PORT`). Write `.dockerignore` with `node_modules`, `.venv`, `.env*` and `.git`. Run `docker build -t notes-api .` and `docker run --env-file .env -p 3000:3000 -e PORT=3000 notes-api`. Write `compose.yaml` with the `api` service and a `redis:7` service for T20. Run `docker compose up`.
- Check: `curl http://localhost:3000/health` gives `{"status":"ok"}`.
- Quiz: why `.env` is in `.dockerignore`; what `-p 3000:3000` maps.

**Task 3: `19-database-migrations`**, "Database migrations"
- Move `001`–`004` into `migrations/`. Add a `schema_migrations(name text primary key, applied_at timestamptz default now())` table. Write a `migrate` script (`migrate.ts` / `migrate.py`) that runs every file not yet listed, in name order, each inside a transaction, and records it.
- Run it against `.env`, then `.env.test` (Node: `npx tsx --env-file=.env migrate.ts`; Python: `python migrate.py --env .env`). Add `005_notes_updated_at.sql` (`alter table notes add column updated_at timestamptz`) as the first new migration.
- Check: running it twice prints `nothing to apply` the second time.
- Quiz: why each migration runs in a transaction; why you never edit an applied migration.

**Task 4: `20-caching-with-redis`**, "Caching with Redis"
- Start Redis with `docker compose up redis`. Add `REDIS_URL` to config with the default `redis://localhost:6379`. Cache `GET /notes/:id` under the key `note:<userId>:<id>` for 60 s (cache-aside). Delete the key on `PATCH` and `DELETE`. Add an `X-Cache: HIT|MISS` header.
- Check: two `curl -i` calls show `MISS`, then `HIT`.
- Quiz: what happens to a stale cache after an update without the delete; why the key includes the user id.

**Task 5: `21-rate-limiting`**, "Rate limiting"
- Write a fixed-window limiter in Redis: `INCR rl:<ip>:<minute>`, plus `EXPIRE 60` on the first hit. Limit `POST /login` and `POST /signup` to 5 a minute per IP. Over the limit, answer `429` with a `Retry-After` header and `{"error":"Too many requests"}`. Mention `trust proxy` on Render (Node: `app.set("trust proxy", 1)`).
- Check: a loop of 6 curls, in a bash `for` loop and a PowerShell `1..6 | %` loop, ends in `429`.
- Quiz: why login is limited; what `Retry-After` tells the client.

**Task 6: `22-file-uploads`**, "File uploads"
- Add `POST /notes/:id/attachment`, multipart, field `file`, at most 2 MB, only `image/png`, `image/jpeg` and `application/pdf`. Save it to `uploads/<random-uuid><ext>`, never the client's filename. Add migration `006_attachments.sql` (`attachment_path text` on notes). Add `GET /notes/:id/attachment`, which streams the file and is owner-only. Close with one line: in production use object storage (S3, R2 or Neon Object Storage).
- Install: `npm i multer @types/multer` / `pip install python-multipart`.
- Check: `curl -F "file=@photo.png"` gives `201`; a 3 MB file gives `413`; a `.txt` file gives `415`.
- Quiz: why not use the client's filename; what `413` means.

**Task 7: `23-background-jobs-and-queues`**, "Background jobs and queues"
- Write a `queue` module with `enqueue(name, payload)`, which does `LPUSH jobs` with JSON. Write `worker.ts` / `worker.py`, which loops on `BRPOP jobs 5`, runs the handler and retries up to 3 times, then pushes to `jobs:failed`. Move the T17 fake password-reset email onto the queue, so the route answers at once. Run the worker in a second terminal and as a second compose service.
- Check: `POST /password/forgot` answers fast, and the worker terminal prints the "sent" line.
- Quiz: why the slow work leaves the request; what happens to a job when the worker crashes mid-job (it is lost with `BRPOP`, which is why real queues use acknowledgements). One line names BullMQ and Celery.

**Task 8: `24-calling-other-apis`**, "Calling other APIs"
- Add `GET /notes/:id/translate?to=fr`, which calls a public echo API (`https://httpbin.org/anything`) as the stand-in "translator". Use a 3 s timeout (`AbortSignal.timeout` / `httpx.Client(timeout=3)`) and 2 retries with backoff, on network errors and `5xx` only. Answer `502` with `{"error":"Translator unavailable"}` when it gives up.
- Check: the normal call gives `200`. Pointing at `https://httpbin.org/status/503` gives `502` after the retries.
- Quiz: why there is no retry on `4xx`; what goes wrong without a timeout.

**Task 9: `25-receiving-webhooks`**, "Receiving webhooks"
- Add `POST /webhooks/payments`. Read the raw body and check the `X-Signature` header, which is an HMAC-SHA256 hex digest of the raw body with `WEBHOOK_SECRET`, using a constant-time compare (`timingSafeEqual` / `hmac.compare_digest`). Answer `401` when it's wrong. Store the event id in `processed_events` (migration `007`) and ignore repeats with `200`.
- Add a tiny `sign.ts` / `sign.py` script that prints a signature, so learners can curl it.
- Check: a signed request gives `200`, the same request again gives `200` with `"duplicate":true`, and a bad signature gives `401`.
- Quiz: why the signature is checked on the raw body; why duplicates happen.

**Task 10: `26-api-docs-with-openapi`**, "API docs with OpenAPI"
- Python: open `/docs`, then add `summary=`, `response_model` and `responses={404: ...}` to the note routes.
- Node: write `openapi.json` by hand for `/health`, `/signup`, `/login` and `/v2/notes`, with a bearer security scheme. Serve it at `/openapi.json` and `/docs` with `swagger-ui-express`.
- Both: use "Try it out" with a token.
- Check: `curl http://localhost:3000/openapi.json` gives JSON with `"openapi": "3.1.0"`.
- Quiz: who reads API docs; what the security scheme does in the UI.

**Task 11: `27-ci-with-github-actions`**, "CI with GitHub Actions"
- Write `.github/workflows/test.yml`: on push and pull_request, check out, set up Node 22 or Python 3.12, install, run migrations against a Postgres service container (`postgres:17`), then run the tests with `DATABASE_URL` pointing at the service. Show the T12 safety check passing, because the URL differs from `.env`. Add a branch protection tip.
- Check: push a branch and see the green check. Break a test and see red.
- Quiz: why CI uses its own database; what a required check prevents.

**Task 12: `28-full-text-search`**, "Full-text search in Postgres"
- Migration `008`: `alter table notes add column search tsvector generated always as (to_tsvector('english', text)) stored` plus a GIN index. Add `GET /v2/notes?q=rice`, which uses `websearch_to_tsquery` and orders by `ts_rank`, and works with T14 paging.
- Check: notes "buy rice" and "rice cooker" match `q=rice`; `q=cook` matches "rice cooker" (stemming).
- Quiz: why `ILIKE '%x%'` gets slow; what stemming does.

**Task 13: Section 7 PR**
- [ ] Run `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] Open the local dev site and check that `/learn` shows "Section 7 · Intermediate" with 11 rows, and that one lesson page renders in both languages. Use the existing dev server on port 3000 if it's running. Never start a second one on 3000.
- [ ] Push the branch and open the PR "Track: Section 7, Intermediate (lessons 18–28)". Bind it with the ccd_pr tools and offer Auto-fix. Do not merge.

#### Section 8, Advanced

Continue on a new branch `feat/advanced-lessons-8`, cut from `feat/advanced-lessons` after Task 13, so the second PR stacks on the first.

**Task 14: `29-transactions-and-locking`**, "Transactions and locking"
- Add a `credits` column (migration `009`, default 10) and `POST /notes/:id/pin`, which costs 1 credit. Do it in a transaction with `select … for update` on the user row. Show the race first: two parallel curls without the lock both pass at 1 credit. Then show it fixed.
- Check: with 1 credit, two parallel pins give one `200` and one `402`.
- Quiz: what `for update` does; why the check and the update must be in one transaction.

**Task 15: `30-slow-queries-and-indexes`**, "Slow queries and indexes"
- Seed 100k notes with a `generate_series` SQL snippet. Run `explain analyze` on the T14 list query and see a Seq Scan. Add migration `010`: `create index on notes (user_id, id)`. Run it again and see an Index Scan and the time drop. Then delete the seed rows.
- Check: compare the timings in the `explain analyze` output.
- Quiz: what an index costs on writes; why the column order in the index matters.

**Task 16: `31-idempotency-keys`**, "Idempotency keys"
- `POST /v2/notes` accepts an `Idempotency-Key` header. Store the key, user id, status and response body in `idempotency_keys` (migration `011`, unique on (user_id, key)). A repeat returns the stored response with `Idempotent-Replay: true`. The same key with a different body gives `422`.
- Check: the same curl twice makes one note, and the second answer has the replay header.
- Quiz: which methods are already idempotent; why the key is per user.

**Task 17: `32-real-time-with-websockets`**, "Real-time with WebSockets"
- Add `/ws?token=…`, which checks the T11 token on connect. On `POST /v2/notes`, send `{"type":"note.created","note":…}` to that user's open sockets (an in-memory map of user id to sockets). Note that this breaks with two servers, and point ahead to T39.
- Check: `npx wscat -c "ws://localhost:3000/ws?token=PASTE_TOKEN_HERE"` in one terminal, a curl POST in another, and the message arrives.
- Quiz: why WebSockets beat polling for this; why the in-memory map fails with two servers.

**Task 18: `33-logs-metrics-and-tracing`**, "Logs, metrics and tracing"
- Turn the T13 log line into JSON with `requestId`, which is taken from `X-Request-Id` or generated, and echoed back. Add `GET /metrics` with request counts and a latency histogram, in Prometheus text format, hand-written with no library. Add one paragraph pointing to OpenTelemetry for tracing.
- Check: `curl -i` shows `X-Request-Id`; `curl /metrics` shows `http_requests_total{route="/health",status="200"} 1`.
- Quiz: why a request id helps; what not to put in labels (user ids and high cardinality).

**Task 19: `34-security-hardening`**, "Security hardening"
- Add security headers (Node: `helmet`; Python: a small middleware setting the same five headers). Add CORS that allows only `CORS_ORIGIN` from config. Set a 100 kB body size limit. Run `npm audit` / `pip-audit`. Add a short CSRF step: Bearer tokens in headers are not sent automatically, so CSRF applies only if you switch to cookies, and then you need `SameSite=Lax` plus a CSRF token.
- Check: `curl -i -H "Origin: https://evil.example"` has no `Access-Control-Allow-Origin`; an allowed origin has it.
- Quiz: what CORS does and doesn't protect; why Bearer headers are not CSRF-prone.

**Task 20: `35-sign-in-with-google`**, "Sign in with Google (OAuth)"
- Create OAuth credentials in Google Cloud Console, with the redirect `http://localhost:3000/auth/google/callback`. Add `GET /auth/google`, which redirects with `state` stored in a short-lived cookie. Add `GET /auth/google/callback`, which checks `state`, exchanges the code for a token at `https://oauth2.googleapis.com/token`, gets the email from `https://openidconnect.googleapis.com/v1/userinfo`, finds or creates the user (migration `012`: `google_sub text unique`, password nullable) and returns the T11 token.
- Check: open `/auth/google` in a browser, and the callback shows `{"token": "..."}`. This one can't be checked without credentials, so record it in the ledger.
- Quiz: what `state` prevents; why the email is checked as verified (`email_verified`).

**Task 21: `36-graceful-shutdown-and-health-checks`**, "Graceful shutdown and health checks"
- Split `/health` (alive) from a new `/ready`, which checks the DB with `select 1` and Redis with `PING`, and answers `503` when either is down. On SIGTERM: stop accepting connections, finish in-flight requests within 10 s, close the pool and Redis, then exit. Python: uvicorn's `--timeout-graceful-shutdown 10` and the lifespan shutdown hook.
- Check: stop Redis and `/ready` gives `503` while `/health` still gives `200`. Press Ctrl+C during a slow request and it still completes.
- Quiz: liveness vs readiness; why the orchestrator sends SIGTERM before SIGKILL.

**Task 22: `37-zero-downtime-deploys`**, "Zero-downtime deploys"
- Use Render's health check path `/ready`. Use expand-and-contract migrations: rename `text` to `body` in three deploys (add the column and write both; backfill and read the new one; drop the old one) with migrations `013`–`014`. Show which code goes in which deploy. Show a rollback on Render.
- Check: run the migration runner between deploys and check that `/v1/notes` and `/v2/notes` both still answer at each stage.
- Quiz: why not rename in one step; what the health check gates.

**Task 23: `38-scaling-out`**, "Scaling out"
- Run two API containers behind an `nginx` load balancer in compose (`nginx.conf` with an `upstream` of `api1` and `api2`). Show what breaks with in-memory state: T21's limiter if it used memory, and T32's sockets. Show what still works: Redis-backed cache and limits. Add a header `X-Served-By` with the hostname.
- Check: repeated curls alternate the `X-Served-By` value.
- Quiz: what "stateless" means here; which earlier lessons already made the API ready.

**Task 24: `39-event-driven-design`**, "Event-driven design"
- Add Redis pub/sub: publish `note.created` on create and subscribe in every server. Each server forwards to its own WebSocket clients, which fixes T32 across T38's two servers. Add a sentence on outbox and Redis Streams or Kafka for durable events.
- Check: with two servers behind nginx, a socket on one server gets a note created through the other.
- Quiz: pub/sub vs a queue (T23); what is lost if a subscriber is down.

**Task 25: Section 8 PR, and final review**
- [ ] Run `npm test` and `npm run typecheck`. Expected: PASS.
- [ ] Check `/learn` for "Section 8 · Advanced" with 11 rows and a total of 39 lessons.
- [ ] Do the whole-branch review per the executing skill.
- [ ] Push and open the PR "Track: Section 8, Advanced (lessons 29–39)", based on `feat/advanced-lessons` until that merges. Bind it and offer Auto-fix. Do not merge.
- [ ] Remind the owner that design work is next. This comes from memory `design-pass-after-lessons`.

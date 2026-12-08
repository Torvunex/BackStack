# Track Content Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Write the 17 shared Node.js/TypeScript + Python track lessons as MDX, each with both languages' code, an "only for this language" note where needed, and a practice quiz, guarded by content tests.

**Architecture:** Lessons live in `content/tracks/<NN-slug>/en.mdx`, one file per topic. Frontmatter is validated by a new shared Zod schema; a small loader in the web app reads them (the later "track system" plan reuses it to render pages). Content tests check frontmatter, MDX compilation, the Node/Python pairing of every code block, and the quiz shape. No pages, API or judge changes in this plan.

**Tech Stack:** MDX, gray-matter, Zod (`packages/shared`), Vitest, `next-mdx-remote/serialize` (compile check), remark-gfm.

**Spec:** `docs/superpowers/specs/2026-12-05-language-tracks-design.md` (the course map, the stack table and the content format). Style reference: the Foundation lessons in `content/foundation/`.

## Global Constraints

- English only (`en.mdx`); no `bn.mdx` files.
- Every code example appears as a **pair**: `<Code node>` immediately followed by `<Code python>` (whitespace only between them), same behaviour in both.
- `<Only node>` / `<Only python>` for prose that applies to one language; short, sparing.
- Stack, exactly: Node 24 LTS + TypeScript run with `tsx`, Express 5, Zod, `pg`, `argon2`, Vitest + Supertest · Python 3.13, FastAPI + Uvicorn, Pydantic, `psycopg` 3, `argon2-cffi`, `python-dotenv` (loads `.env`), pytest + FastAPI `TestClient` (needs `httpx`). No other libraries in lesson code.
- Servers read the port from the `PORT` env var (default `3000` in both languages) and the database from `DATABASE_URL`, matching the judge's learner contract.
- Auth is a random session token stored **hashed** in a `sessions` table, sent as `Authorization: Bearer <token>`.
- Table names lessons and the exam use: `users(id, email, password_hash, name)`, `notes(id, user_id, text)`, `sessions(token_hash, user_id, expires_at)`.
- SQL in code is always parameterised (`$1` in `pg`, `%s` in `psycopg`); never built from strings, except in the one T8 example that shows why not, clearly marked as wrong.
- Local database: a free hosted Postgres (Neon) connection string; no Docker, no local Postgres install.
- Sections: 1 = T1–T4, 2 = T5–T7, 3 = T8–T9, 4 = T10–T11, 5 = T12–T13, 6 = T14–T17.
- Each lesson: starts with `**Goal:**`, 10–15 `estimatedMinutes`, ends with a "Try it" section, has a frontmatter `quiz` of 2–4 questions; written for someone who finished Foundation (T2–T3: someone who has never coded). Plain, short sentences, like Foundation.
- No emoji in lesson text.

## Review Focus

1. **A code pair that doesn't do the same thing** (e.g. Node returns 201, Python 200; different JSON keys). Reviewer reads every pair side by side against the lesson's goal; Task 1's test only checks that pairs exist.
2. **Code that doesn't run.** Each task's verification runs the Node server examples for T4–T11 with `tsx` and calls them with `curl`. Python is **not installed on this machine**: Python examples are reviewed by reading unless Python 3.13 is installed first (tell the owner).
3. **A lesson using something not yet taught** (e.g. T5 using Zod before T6, T8 using a hashed password). Reviewer checks each lesson against earlier lessons only.
4. **Security mistakes taught as normal:** string-built SQL, plain-text or logged passwords, tokens stored unhashed, secrets committed. Reviewer greps lesson code for these.
5. **Quiz answers that are wrong or ambiguous.** Task 1's test checks the answer index is in range; reviewer checks each answer and its `why`.

---

### Task 1: Track lesson schema, loader and content tests

**Files:**
- Create: `packages/shared/src/track.ts`, `packages/shared/src/track.test.ts`
- Modify: `packages/shared/src/index.ts` (export)
- Create: `apps/web/src/lib/tracks.ts`, `apps/web/src/lib/tracks.test.ts`
- Create: `content/tracks/.gitkeep` (removed in Task 2)

**Interfaces:**
- Produces `trackLessonMetaSchema` and `type TrackLessonMeta`: `lessonMetaSchema` (without `videoId`) plus `section: 1|2|3|4|5|6`, `challenges?: string[]` (challenge slugs, non-empty strings), `quiz: QuizQuestion[]` (2–4 items), where `QuizQuestion = { q: string; options: string[] /* 2–4 */; answer: number /* index into options */; why: string }`.
- Produces in `apps/web/src/lib/tracks.ts`: `listTrackLessons(root?: string): Promise<TrackLessonMeta[]>` (sorted by `order`; same error style as `listLessons` in `content.ts`: invalid frontmatter, slug ≠ directory, duplicate order, missing `en.mdx` all throw with the file path), `getTrackLesson(slug: string, root?: string): Promise<{ meta: TrackLessonMeta; source: string } | null>` (null for unknown or path-escaping slugs), and `findCodePairProblems(source: string): string[]` (empty when fine). Root defaults to `defaultContentRoot()` from `content.ts`; lessons are under `<root>/tracks/`.

- [ ] **Step 1: Write failing tests**
  - `track.test.ts`: a valid meta parses; `section: 7` fails; a quiz with 1 question fails; a question with 5 options fails; `answer: 3` with 3 options fails; `challenges: [""]` fails.
  - `tracks.test.ts` (temp dir fixtures, like `content.test.ts`): sorts by order; invalid frontmatter throws with `<slug>/en.mdx` in the message; slug/directory mismatch throws; `getTrackLesson("../foundation/x")` returns null.
  - `findCodePairProblems`:
    - `'<Code node>\n```ts\na\n```\n</Code>\n\n<Code python>\n```py\nb\n```\n</Code>'` → `[]`
    - a `<Code node>` with no following python block → one problem mentioning "line N"
    - a `<Code python>` first → one problem
    - two node blocks then two python blocks → problems
    - `<Only ruby>` → one problem; `<Only node>` → `[]`
  - "repository content" block (real `content/tracks/`, skipped with `it.skipIf` while the directory has no lessons): every lesson validates; orders are exactly 1..N with no gaps; every file compiles with `serialize(source, mdxOptions)`; every file has `**Goal:**` and a `## Try it` heading; `findCodePairProblems` returns `[]`; every lesson has at least one `<Code node>`; sections never go down as order goes up.
- [ ] **Step 2: Run** `npx vitest run packages/shared/src/track.test.ts apps/web/src/lib/tracks.test.ts` → FAIL (modules missing).
- [ ] **Step 3: Implement** the schema and `tracks.ts`. `findCodePairProblems` scans lines for opening tags `<Code (node|python)>` and `<Only (\w+)>`; a node opener must have its `</Code>` followed (blank lines only) by `<Code python>`; anything else is a problem naming the 1-based line. Reuse `content.ts`'s parsing helpers by exporting them rather than copying.
- [ ] **Step 4: Run** the same command → PASS; `npm run typecheck` → no errors.
- [ ] **Step 5: Commit** `feat(content): track lesson schema, loader and content checks`.

### Task 2: Section 1, Getting started (T1–T4)

**Files:** Create `content/tracks/{01-your-tools,02-language-essentials,03-working-with-data,04-your-first-server}/en.mdx`; delete `content/tracks/.gitkeep`.

**Interfaces:** Consumes Task 1's schema and checks. `04-your-first-server` frontmatter: `challenges: ["01-health-check"]`.

- [ ] **Step 1: Write T1–T4** to the course map's goals (`section: 1`, orders 1–4):
  - T1: install Node 24 / Python 3.13 and VS Code; open a terminal; `npm init` + `tsx` vs `python -m venv` + `pip`; run a `hello` script. Windows and macOS/Linux commands where they differ.
  - T2: variables, functions, `if`, loops, lists/arrays, objects/dicts, reading an error message. Every concept: one pair, one sentence.
  - T3: JSON to data and back (`JSON.parse`/`json.loads`), `try`/`catch` vs `try`/`except`, modules and packages (npm vs pip + venv in `<Only>`); builds a script that reads `notes.json`.
  - T4: a framework server answering `GET /health` with `{"status":"ok"}` on `PORT` (default 3000); unknown path gives 404; call with browser and `curl`; ends by pointing at the `01-health-check` challenge.
- [ ] **Step 2: Run** `npx vitest run apps/web/src/lib/tracks.test.ts` → PASS (repository content now runs).
- [ ] **Step 3: Verify T4's Node server:** save its code to a scratch dir, `npm i express` + `npx tsx server.ts`, then `curl -s localhost:3000/health` → `{"status":"ok"}` and `curl -s -o /dev/null -w "%{http_code}" localhost:3000/nope` → `404`. Stop the server.
- [ ] **Step 4: Commit** `content(tracks): section 1, getting started`.

### Task 3: Section 2, Building an API (T5–T7)

**Files:** Create `content/tracks/{05-routes-and-methods,06-request-bodies-and-validation,07-status-codes-and-errors}/en.mdx`.

**Interfaces:** `07-status-codes-and-errors`: `challenges: ["02-echo-json", "03-validate-input", "04-todo-crud"]`.

- [ ] **Step 1: Write T5–T7** (`section: 2`, orders 5–7):
  - T5: GET/POST/PATCH/DELETE routes for an in-memory todo list; path params (`/todos/:id` / `/todos/{id}`) and a query param (`?done=true`).
  - T6: JSON bodies; validation with Zod / Pydantic; 400 with `{"error": "..."}` on bad input. `<Only python>` note: FastAPI's default is 422; the lesson shows the handler that turns validation errors into 400 `{"error": ...}` so both tracks answer the same.
  - T7: 201/204/404/409 on purpose; one error handler giving `{"error": "..."}` everywhere; the full in-memory todo API.
- [ ] **Step 2: Run** the content tests → PASS.
- [ ] **Step 3: Verify T7's Node API** in a scratch dir: create a todo → 201, list → 200 array, PATCH → 200, DELETE → 204, unknown id → 404, invalid body → 400 `{"error":…}`.
- [ ] **Step 4: Commit** `content(tracks): section 2, building an API`.

### Task 4: Section 3, Data that lasts (T8–T9)

**Files:** Create `content/tracks/{08-connecting-to-a-database,09-designing-your-tables}/en.mdx`.

**Interfaces:** `09-designing-your-tables`: `challenges: ["05-persist-notes"]`.

- [ ] **Step 1: Write T8–T9** (`section: 3`, orders 8–9):
  - T8: get a free Neon connection string; put it in `DATABASE_URL` (a `.env` file that is never committed; `.gitignore` shown); connect with `pg` / `psycopg`; insert and select notes with parameterised queries; one clearly marked "never do this" string-built query with a one-line SQL-injection example.
  - T9: a `schema.sql` with `users`, `notes(user_id references users(id))` and `sessions` as in Global Constraints; running it; changing a table safely (a second numbered `.sql` file as a simple migration); keys and why `notes.user_id` exists.
- [ ] **Step 2: Run** the content tests → PASS.
- [ ] **Step 3: Verify** T9's `schema.sql` applies to an empty local Postgres (the repo's compose database, a throwaway schema: `psql "$LOCAL_URL" -c "create schema t9; set search_path=t9;" -f schema.sql`), then drop that schema. Never run it against Neon production.
- [ ] **Step 4: Commit** `content(tracks): section 3, data that lasts`.

### Task 5: Section 4, Users and safety (T10–T11)

**Files:** Create `content/tracks/{10-sign-up-and-passwords,11-sign-in-and-protecting-routes}/en.mdx`.

**Interfaces:** `11-sign-in-and-protecting-routes`: `challenges: ["06-protected-notes"]`.

- [ ] **Step 1: Write T10–T11** (`section: 4`, orders 10–11):
  - T10: `POST /signup {email, password, name}` → 201 `{id, email, name}`; argon2 hashing with library defaults; duplicate email → 409; never return or log the password.
  - T11: `POST /login` → 200 `{token}` (32 random bytes, hex), store its SHA-256 in `sessions` with an expiry; middleware/dependency reading `Authorization: Bearer`; 401 without a valid token; `/notes` returns only the user's notes; another user's note → 404 (and why 404 instead of 403 here).
- [ ] **Step 2: Run** the content tests → PASS.
- [ ] **Step 3: Verify T11's Node API** against the local compose Postgres with T9's schema: signup 201 (no password in body), same email 409, login 200 with token, `/notes` without token 401, with token 200, user B reading user A's note 404, and `select password_hash from users` shows an `$argon2id$` hash.
- [ ] **Step 4: Commit** `content(tracks): section 4, users and safety`.

### Task 6: Section 5, Ready for the real world (T12–T13)

**Files:** Create `content/tracks/{12-testing-your-api,13-config-logs-and-deploying}/en.mdx`.

- [ ] **Step 1: Write T12–T13** (`section: 5`, orders 12–13; no `challenges`):
  - T12: test the notes API with Vitest + Supertest / pytest + `TestClient`: a health test, a signup test, a 401 test; running tests before every change.
  - T13: settings from env vars with safe defaults; one log line per request (method, path, status, time; never bodies or tokens); deploying to Render's free tier with `DATABASE_URL` set there; ends by introducing the track exam (Notes API) and what it checks.
- [ ] **Step 2: Run** the content tests and the whole suite (`npm test`) → PASS; `npm run typecheck` → no errors.
- [ ] **Step 3: Verify T12's Node tests** run green in a scratch copy of T11's API (`npx vitest run`).
- [ ] **Step 4: Commit** `content(tracks): section 5, ready for the real world`.

### Task 7: Section 6, Going further (T14–T17)

**Files:** Create `content/tracks/{14-lists-paging-sorting-filtering,15-roles-and-access-control,16-versioning-your-api,17-password-reset-and-change}/en.mdx`.

**Interfaces:** `17-password-reset-and-change`: `challenges: ["07-admin-and-paging"]`.

- [ ] **Step 1: Write T14–T17** (`section: 6`, orders 14–17), building on T11's notes API:
  - T14: `GET /notes?limit=&cursor=` (limit 1–50, default 20) returning `{ items, next }` where `next` is an opaque cursor or `null`; `?sort=` accepts only `created_at` or `-created_at` (anything else → 400); filtering with `?q=` stays parameterised.
  - T15: `role text not null default 'user'` on `users` (a migration file, as in T9); one `requireRole("admin")` middleware / FastAPI dependency; 401 without a token, 403 for the wrong role; `GET /admin/users` lists users without password hashes.
  - T16: keep `/v1/notes`, add `/v2/notes` that returns a new `createdAt` field; what breaks clients (removing or renaming fields, changing types) and what doesn't (adding fields); a `Deprecation` header on the old version.
  - T17: `password_resets(token_hash, user_id, expires_at, used_at)`; `POST /password/forgot` → always 202, prints the reset link to the server log (fake mailer); `POST /password/reset` → 204, token single-use, 30-minute expiry, deletes the user's sessions; `POST /password/change` needs the current password. Explains what a real email service adds.
- [ ] **Step 2: Run** the content tests and `npm test` → PASS.
- [ ] **Step 3: Verify T14 and T17's Node code** against local compose Postgres: `?limit=2` returns 2 items and a `next` that returns the rest; `?sort=password` → 400; forgot → 202 for known and unknown emails with the link logged only for the known one; reset with the logged token → 204, the same token again → 400, the old session token → 401.
- [ ] **Step 4: Commit** `content(tracks): section 6, going further`.

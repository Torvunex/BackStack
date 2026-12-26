# Rust Track Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Rust a fourth track for people who already know one language: lessons 04–39 and all 7 Lab challenges get Rust code, lessons 01–03 show a short Rust setup box, and learners can pick Rust once it is complete.

**Architecture:**
- The Go track built the machinery: `TRACKS` vs `PICKABLE_TRACKS`, `<Code x>`/`<Only x>` runs checked in `TRACKS` order, Lab starters per language, and `backstack-lab` 0.4.0 already starts `Cargo.toml` projects (`cargo run`, 300 s timeout). The Neon check constraint already allows `rust`. This plan adds `rust` to that machinery and writes the content.
- Rust stays out of `PICKABLE_TRACKS` until the last task, so half-written Rust content never reaches a learner.
- Rust code is built, linted and, where the lesson has a curl check, run in Docker (`rust:1-slim`). Nothing is installed on Windows.

**Tech Stack:** Next.js 16 / MDX, Zod in `packages/shared`, Vitest. The learner's Rust project: Axum on Tokio, `serde`/`serde_json`, `sqlx` (Postgres, runtime queries, not the compile-time macros), `argon2`, `redis`, `tower-http`, Axum's websocket support, `tokio::test` with `tower::ServiceExt` for tests, plus the per-lesson crates in the table under Tasks 3–7.

**Spec:** `docs/superpowers/specs/2026-12-25-go-and-rust-tracks-design.md`

## Global Constraints

- **Rust starts at lesson 04.** Lessons 01–03 get no Rust code; a Rust learner sees a "Rust setup" box at the top (install rustup, `cargo new notes-api`, `cargo run`) and a note that these lessons teach basics they already know, pointing to "Skip lessons I know". Progress, quizzes and next-lesson logic don't change.
- **Same lesson, same output.** Every "Check it works" block is shared by all tracks. Rust handlers give the same status codes, JSON field names, field order, error messages and empty-list shape (`[]`) as Node, Python and Go in that lesson.
- **Code order.** A code step is a run of `<Code node>`, `<Code python>`, `<Code go>`, `<Code rust>`, only blank lines between. Shared commands sit outside `<Code>` blocks.
- **Lean writing:** no essays. Rust notes go in `<Only rust>`, at most two sentences per step. Shared prose that names languages gains a Rust sentence in `<Only rust>` rather than being rewritten.
- **Passwords are argon2** (argon2id, `argon2` crate defaults).
- **Rust project shape:** crate `notes-api`, binary, modules split by topic (`main.rs`, `notes.rs`, `auth.rs` …) as lessons grow. `PORT` defaults to `3000`.
- **Versions:** current stable Rust (edition 2024) and the newest release of each crate at the time of writing, pinned in the lesson's `cargo add name@x.y` commands.
- **Neon URLs** carry `sslmode=require&channel_binding=require`. sqlx must connect to such a URL (TLS feature `tls-rustls`); if sqlx rejects `channel_binding`, strip it the way the Go track once did and say why in one `<Only rust>` sentence.
- **Verification in Docker only:** `rust:1-slim` with `-v bs-cargo-registry:/usr/local/cargo/registry -v bs-cargo-target:/work/target`; local Postgres (`backstack_postgres`, 5432) and Redis (`docker run -d --rm --name bs-go-redis -p 6390:6379 redis:7-alpine`) at `host.docker.internal`. Never publish ports 3000 or 4000; stop only containers you start.
- **No production changes without the owner.** Pushing and opening PRs needs the owner's go-ahead at each PR checkpoint. No npm release is needed (0.4.0 already detects `Cargo.toml`).
- **Commits:** by path, never `git add -A`. Each ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. The owner's uncommitted line-ending edits stay uncommitted.

## Review Focus

1. **A Rust learner opens lesson 01–03.** Expected: the Rust setup box and the skip note, and no empty code steps left as gaps that look broken. Pinned by the Task 1 page test.
2. **A learner sets `track: "rust"` through the API before Rust is ready.** Expected: 400 until Task 9. Pinned by the Task 1 `trackPutSchema` test.
3. **Neon's `channel_binding=require` in `DATABASE_URL`.** Expected: lesson 08's Rust code connects. Pinned by the Task 3 verification against a local TLS Postgres URL carrying the parameter.
4. **First `cargo run` compiles for minutes.** Expected: the Lab waits (300 s) and lessons warn once that the first build is slow. Pinned by the existing `detectStart` test and a Task 3 lesson 04 note.
5. **Empty lists and `Option` fields in Rust JSON.** `serde` writes `null` for `None` and `skip_serializing_if` drops fields. Expected: the lesson's shared output. Every list endpoint's curl check is run on an empty table in Tasks 3–7.

---

### Task 1: Rust in the track list, lessons and the content checker

**Files:**
- Modify: `packages/shared/src/track.ts`, `track.test.ts`
- Modify: `apps/web/src/components/track/trackMdx.tsx`, `apps/web/src/lib/mdx.ts` (if it switches on track), `apps/web/src/components/lesson/CodeBlock.tsx` (rust label), `apps/web/src/components/track/TrackChooser.tsx`, `apps/web/src/lib/courseStats.ts`, `apps/web/src/messages/en.json`
- Create: `apps/web/src/components/track/RustSetup.tsx`; render it from `apps/web/src/app/(site)/learn/track/[slug]/page.tsx`
- Modify: `apps/web/src/lib/tracks.ts`, `apps/web/src/lib/tracks.test.ts`
- Test: the existing trackMdx, chooser, courseStats and track page tests

**Interfaces:**
- Produces: `TRACKS = ["node", "python", "go", "rust"] as const`; `PICKABLE_TRACKS` unchanged (`node`, `python`, `go`).
- Produces: `RUST_FROM_ORDER = 4` and `RUST_LESSONS_THROUGH` (starts at `3`, meaning none required) in `tracks.test.ts`, so lessons with order in `[4, RUST_LESSONS_THROUGH]` must have `<Code rust>` in every code step.
- Produces: `<RustSetup lang>` shown above the lesson body when the shown track is `rust` and the lesson's order is below 4. Messages: `track.rust` "Rust", `track.rustBlurb` "For people who already know one language.", `rustSetup.title` "Rust setup", `rustSetup.note` "These lessons cover basics you already know. Set up Rust below, then skip ahead with Skip lessons I know."

- [ ] **Step 1: Write the failing tests:**
  - `track.test.ts`: TRACKS lists node, python, go, rust in that order; `trackPutSchema` rejects `rust`.
  - `findCodePairProblems`: node, python, go, rust in order passes; rust before go fails; `<Only rust>` is accepted; a step missing rust fails only when `required` includes rust.
  - trackMdx: `<Code rust>` shows only on the rust track.
  - Track page: with track `rust`, lesson `01-your-tools` renders `rustSetup.title`; lesson `04-your-first-server` does not.
  - TrackChooser: still renders only `PICKABLE_TRACKS` (three cards), so Rust isn't offered yet.
- [ ] **Step 2: Run** those tests. Expected: FAIL on the rust cases.
- [ ] **Step 3: Implement.** Fix every non-exhaustive `Track` switch `tsc` reports by adding a `rust` branch. The setup box: rustup from rustup.rs, VS Code's rust-analyzer extension, `cargo new notes-api`, `cargo run`, expected `Hello, world!`.
- [ ] **Step 4: Run** the tests and `npx tsc --noEmit` in `apps/web` and `apps/api`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: add rust to the track list, hidden until its lessons exist`.

### Task 2: The Lab speaks Rust

**Files:**
- Modify: `packages/challenges/src/schema.ts` (starter languages gain `rust`), `src/challenges/01-health-check.ts`, `02-echo-json.ts`, `challenges.test.ts`
- Create: `packages/challenges/solutions/<slug>/rust/Cargo.toml` and `src/main.rs` for all 7 slugs
- Modify: `packages/lab-cli/src/reference.test.ts` (a `rustIt` like `goIt`), `apps/web/src/components/lab/ChallengeStatement.tsx`, `lab.test.tsx`

- [ ] **Step 1: Write the failing tests:** challenges 01 and 02 have a `rust` starter; `ChallengeStatement` on the rust track shows the Rust starter first and the others folded in `TRACKS` order; `rustIt` cases exist for all 7 slugs.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** the schema, starters and UI.
- [ ] **Step 4: Write the 7 Rust solutions** (Axum, Tokio, serde; sqlx for 05–07; argon2 for 06). `rustIt` runs `cargo run` when `cargo` is on PATH, otherwise in Docker when `BACKSTACK_RUST_DOCKER=1` (`rust:1-slim`, the cargo volumes, `-w /app`), otherwise skips.
- [ ] **Step 5: Run** `BACKSTACK_RUST_DOCKER=1 npx vitest run packages/lab-cli/src/reference.test.ts` with the local Postgres up. Expected: 7 Rust solutions PASS alongside Node and Go. Run the lab-cli, challenges and lab component suites. Expected: PASS.
- [ ] **Step 6: Commit** `feat(lab): Rust starters and Rust reference solutions`.

### Tasks 3–7: Rust code for lessons 04–39, in five batches

| Task | Lessons | Notes |
|---|---|---|
| 3 | 04–10 | 04 Axum server on Tokio, note that the first build is slow · 05 Axum routes and path/query extractors · 06 `Json<T>` with serde and hand-written checks, matching the shared 400 messages · 07 one error type implementing `IntoResponse` · 08 `sqlx::PgPool`, Neon URL check (Review Focus 3) · 09 table design with sqlx queries · 10 `argon2` |
| 4 | 11–17 | 11 the same session/token approach as Node, middleware via `axum::middleware::from_fn` · 12 `tokio::test` + `tower::ServiceExt::oneshot` against `.env.test` · 13 config from env, `tracing` logs · 14 paging with sqlx · 15 role extractor · 16 versioned routers · 17 reset tokens |
| 5 | 18–24 | 18 multi-stage Dockerfile (`rust:1-slim` → `gcr.io/distroless/cc`) · 19 sqlx migrations (`sqlx::migrate!` reading `migrations/`), matching the shared migration output · 20 `redis` crate with `tokio-comp` · 21 rate limiting as in Node · 22 Axum `Multipart` · 23 the same Redis list worker approach as Go (LPUSH/BRPOP) · 24 `reqwest` with timeouts |
| 6 | 25–31 | 25 `hmac` + `sha2` · 26 OpenAPI matching what Node does (`utoipa` or a hand-written file) · 27 `dtolnay/rust-toolchain` in GitHub Actions, `cargo test`, `cargo clippy` · 28 full-text search via sqlx · 29 sqlx transactions · 30 indexes and `explain` · 31 idempotency keys |
| 7 | 32–39 | 32 Axum websockets · 33 `tracing` JSON logs, metrics, OpenTelemetry · 34 `tower-http` CORS and request-body limit, security headers, `cargo audit` · 35 `oauth2` crate · 36 graceful shutdown with `tokio::signal` · 37 zero-downtime notes · 38 scaling out · 39 Redis streams |

**Files:** `content/tracks/<slug>/en.mdx` for the batch; `apps/web/src/lib/tracks.test.ts` (`RUST_LESSONS_THROUGH`). Scratch work in `.superpowers/rust-work/<slug>/` (git-ignored).

- [ ] **Step 1: Raise the threshold first.** Set `RUST_LESSONS_THROUGH` to the batch's last order. Run `npx vitest run apps/web/src/lib/tracks.test.ts`. Expected: FAIL, naming each code step in the batch without `<Code rust>`.
- [ ] **Step 2: Write the Rust blocks.** A `<Code rust>` after every `<Code go>` (` ```rust ` for code, ` ```bash ` for cargo commands); `<Only rust>` notes where the other languages have tool notes. Quizzes stay shared; only append a Rust clause to an answer's `why` when the shared one names languages.
- [ ] **Step 3: Verify each lesson in Docker.** Assemble the learner's project as it stands at the end of the lesson in `.superpowers/rust-work/<slug>/`; run `cargo build`, `cargo clippy -- -D warnings`, `cargo fmt --check`; start the server and run the lesson's curl check (list endpoints also on an empty table); for lessons with tests, `cargo test`.
- [ ] **Step 4: Run** `npx vitest run apps/web/src/lib/tracks.test.ts apps/web/src/lib/content.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit one commit per lesson**, `content(rust): <lesson title>`, by path. **PR checkpoint** after each batch.

### Task 8: Rust in the Guides

Only if the Guides plan (`docs/superpowers/plans/2026-12-26-guides.md`) has shipped; otherwise the Guides plan's executor does this step when it runs after Rust.

- [ ] **Step 1:** In `apps/web/src/lib/guides.ts`, `GUIDE_LANGS` gains `"rust"`. Run the guides content test. Expected: FAIL naming every guide code step without `<Code rust>`.
- [ ] **Step 2:** Add `<Code rust>` to every guide code step and verify each Rust program as in Tasks 3–7 (Monetization/Fees against `stripe/stripe-mock` with the `async-stripe` crate).
- [ ] **Step 3:** Run the guides tests. Expected: PASS. Commit `content(guides): Rust`.

### Task 9: Show Rust to learners

**Files:** `packages/shared/src/track.ts` (`PICKABLE_TRACKS` adds `rust`), `track.test.ts`; `apps/web/src/lib/tracks.test.ts` (remove `RUST_LESSONS_THROUGH`: rust required from order 4 on); `TrackChooser.tsx` (four cards; Rust's card shows `track.rustBlurb`); `en.json` (`home.feat3Body` → "Same lessons in every language. Pick Node.js, Python, Go or Rust and switch any time.", and other copy that lists the languages); Lab hints that list languages.

- [ ] **Step 1: Preconditions.** Read-only SQL on Neon: `user_tracks_track_check` includes `'rust'`. Expected: yes (applied with migration 0006).
- [ ] **Step 2: Update the tests:** `trackPutSchema` accepts `rust`; the chooser renders four cards; `courseStats().languages === 4`; every lesson from 04 requires rust. Run them. Expected: FAIL.
- [ ] **Step 3: Implement** the edits. Four cards: two columns on small screens, four only where the buttons fit.
- [ ] **Step 4: Run** the full check script. Expected: green. In the browser, signed in on a spare port: picking Rust on `/learn` shows the setup box in lesson 01 and Rust code in lesson 04; Lab challenge 01 shows the Rust starter first.
- [ ] **Step 5: Commit** `feat: learners can pick the Rust track`. **PR checkpoint.** Remind the owner to redeploy the API on Render with this change.

## Done means

Each task's PR description lists what changed, how it was verified (test names and the Docker runs), and what could not be verified (for example, a real Neon connection from Rust).

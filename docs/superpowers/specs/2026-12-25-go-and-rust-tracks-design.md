# Go and Rust tracks, and eight new lessons: design

## Why
BackStack teaches backend in Node (TypeScript or JavaScript) and Python. The owner wants learners to be able to pick Go or Rust too, so the site is the place to learn backend in the language they choose, and wants more lessons beyond the current 39.

## Goals
- **Go** is a full third track: every one of the 39 track lessons and every one of the 7 Lab challenges has Go code, chosen in the track picker like Node and Python.
- **Rust** is a fourth track for people who already know one language. It starts at lesson 04 (Your first server). Lessons 01–03 show Rust learners one short setup box instead of the beginner basics.
- **Eight new lessons**, written in every track: sessions vs tokens with refresh tokens, sending email, taking payments with Stripe, scheduled jobs (cron), soft delete and audit logs, HTTP caching with ETags, multi-tenant apps, and the outbox pattern. That brings the track to 47 lessons.

## Non-goals
- Foundations lessons (00–10) and their "In real code" boxes stay Node and Python.
- No new site languages (the site stays English).
- The Guides section is a separate piece of work, designed on its own.

## Anti-goals
- Essays. Lessons stay lean: steps, commands, code, a curl check, a quiz (see the lesson-style memory and the 2026-12-20 lesson format).
- Lesson code that has never been compiled or run. Every Go and Rust snippet that forms a program is built and, where it serves, run before it ships.
- Different lessons per language. Every track teaches the same steps; only the code and the language-specific notes differ.

## Approaches considered
1. **Extend the existing `<Code>` and `<Only>` blocks to four languages (chosen).** A code step becomes a run of `<Code node>`, `<Code python>`, `<Code go>`, `<Code rust>` blocks; prose for one language uses `<Only go>` or `<Only rust>`. It reuses the track pages, picker, progress and Lab. The cost is widening a few `"node" | "python"` types and the content checker.
2. **Separate lesson files per language** (`en.go.mdx`). This duplicates the shared prose, so a fix to one step has to be made four times. Rejected.
3. **Rust as a full 39-lesson track.** Rust's basics (ownership, borrowing, async) would bloat lessons 01–03 against the lean style. Rejected in favour of starting at 04, which the owner approved.

## How it works for a learner
- The track picker offers Node, Python, Go and Rust. Rust's card says it's for people who already know one language.
- A Go learner sees Go code in every lesson and Go starter code in the Lab. A Rust learner opening lessons 01–03 sees a "Rust setup" box at the top (install rustup, `cargo new`, run it) and a note that these lessons teach basics they already know, pointing to "Skip lessons I know". The lessons, their quizzes and progress stay as they are: a Rust learner skips or completes them like anyone else, so progress totals and next-lesson logic don't change (Claude's call). From 04 on, the lessons are full Rust.
- The Lab's checks are language-neutral (HTTP), so Go and Rust servers pass the same challenges.

## Libraries (the builder's starting picks, marked as Claude's calls)
- **Go:** the standard library `net/http` with Go 1.22 routing (`GET /notes/{id}`), `encoding/json`, `pgx` for Postgres, `golang.org/x/crypto/argon2` (or `alexedwards/argon2id`), `go-redis`, `golang-jwt` where tokens are needed, `gorilla/websocket` or `coder/websocket` for lesson 32, `testing` + `httptest` for tests.
- **Rust:** Axum on Tokio, `serde`/`serde_json`, `sqlx` (Postgres), `argon2`, `redis`, `jsonwebtoken`, `tower-http`, Axum's websocket support, `tokio::test` with `reqwest` or `tower::ServiceExt` for tests.
- Each advanced lesson uses the most common library for its topic in that language; the choice is named once in the lesson.
- **Passwords are argon2 in every track**, because lesson 10's shared prose and the quizzes in 10, 11 and 17 teach argon2 (and bcrypt's 72-byte limit would clash with lesson 10's 200-character passwords). Claude's call.
- **New lessons that touch outside services** (Claude's call): "Sending email" sends through a local catch-all mail server (Mailpit in Docker) so learners need no provider or domain, and names how to switch to a real provider. "Taking payments" uses Stripe test mode with the learner's own free test keys. Google sign-in (lesson 35) and Stripe are verified by building and by running against a fake (stripe-mock, or a stubbed token endpoint), not with real credentials.

## Code changes outside content
- `TRACKS` (`packages/shared/src/track.ts`) becomes `node`, `python`, `go`, `rust`.
- The database check `user_tracks_track_check` must allow `go` and `rust`: a new Drizzle migration. **The owner applies it to Neon**; it ships before or with the first PR that lets a learner pick Go.
- The track picker, track labels (`track.go`, `track.rust`), `trackMdx.tsx` (`<Code>`/`<Only>` flags), `Code.tsx`, `mdx.ts`, the Lab's `ChallengeStatement` starter tabs, and the challenge starter type gain the new languages.
- The content checker (`lib/tracks.ts`) changes from "node then python" to: a code step is a run of `<Code>` blocks in the order node, python, go, rust; node and python are always present; go is required in every lesson; rust is required from order 4 on and in the eight new lessons.
- Course stats and anything else that lists tracks follow `TRACKS`.
- **The Lab CLI** (`packages/lab-cli`, published as `backstack-lab`) learns to start Go and Rust servers: `detectStart` recognises `go.mod` (`go run .`) and `Cargo.toml` (`cargo run`), and the start timeout grows for these so a first `cargo run` compile isn't cut off. This needs a new CLI release that **the owner publishes**; until it's out, Go and Rust learners pass `--start` themselves, and the Lab pages say so.

## Verification
- Go and Rust toolchains are needed on the build machine to compile lesson code; neither is installed today. Installing them is the owner's call (one `winget` command each).
- Each lesson's Go and Rust programs are extracted to a scratch folder and built (`go build`, `cargo build`); servers are started and hit with the lesson's own curl check where the lesson has one.
- The 7 Lab solutions in Go and Rust are run against the Lab's checks.
- Site checks (type check, tests, builds) run on every PR as now.

## Delivery
1. **Go plumbing PR:** types, picker, checker, Lab tabs, migration, with Go hidden from the picker until its lessons exist.
2. **Go lessons in batches of about 8 lessons, one PR each** (01–08, 09–16, 17–24, 25–32, 33–39), plus the Go Lab solutions and starters. The last batch shows Go in the picker.
3. **Rust:** plumbing, then lessons 04–39 in batches, then the Lab.
4. **Eight new lessons** in all four tracks, in one or two PRs, placed as a new section after lesson 39.

## Calls left to the builder (marked as Claude's)
- Exact library per advanced topic, within the picks above.
- Wording of the Rust setup box and the "already know one language" note.
- Where each of the eight new lessons sits in the order, and their quiz questions.

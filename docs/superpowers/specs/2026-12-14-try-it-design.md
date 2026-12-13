# "Try it" exercises for Foundations: design

Date: 2026-12-14. Branch: `feat/try-it`, cut from `fix/foundations-cleanup` (PR #15), because both change Foundations lessons 03, 04, 06, 07 and 08. If PR #15 merges first, rebase onto `main`.

Mockup the owner approved: `.superpowers/brainstorm/1009-1796413677/content/try-it-preview.html`. It is git-ignored, but it is the reference for look and behaviour.

## Why

A senior developer reviewed the Foundations course. The verdict: the lessons are good, but they are all reading. Learners follow code and then freeze on a blank file. The owner has said they have the same problem. After about 80 minutes of reading, a learner can recognise a 401 but can't write a request or a query.

The Lab, which runs real code, is a large separate project. This work gives every numbered Foundations lesson a small exercise that runs entirely in the browser, with no server, no setup and no account data.

Success: a learner who finishes Foundations has typed a real HTTP request, a route, valid JSON, two SQL queries and a safe `Set-Cookie` line, and had each one checked.

## Goals

- One "Try it" box in each of lessons 1 to 10. The welcome page gets none.
- The difficulty grows across the course. The owner chose **C: both**:
  - Lessons 1, 2, 4, 9 and 10 are **pick**: multiple choice.
  - Lessons 3, 5, 6, 7 and 8 are **type**: the learner types something and the page checks it.
- Answers are checked by meaning, not exact text, so any correct answer passes.
- Learners never get stuck: a wrong answer shows a hint, and "Show answer" appears after 2 wrong checks.

## Non-goals

- Saving results, counting them toward progress, awarding XP, or gating "Mark as complete". "Try it" is optional practice, like the track practice quizzes.
- Running JavaScript or Python written by the learner. That is the Lab's job.
- Exercises in the track lessons. They may come later and should be able to reuse this.
- Bangla content. Lessons are English-only today; the UI strings go in `en.json` like every other string.
- Any API or database change.

## Anti-goals: things that would make this a failure even if it works

- **A correct answer marked wrong.** This is the worst outcome for a beginner. Every typed checker must accept reasonable variations (see Checkers). When in doubt, accept.
- **Homework that blocks.** Nothing may block reading or completing a lesson.
- **Heavy pages.** The SQL engine, about 1 MB, must not load until the learner presses the button. No page other than lesson 7's may load it.

## Approaches considered

- **A. In the lesson file (chosen by the owner).** Each lesson's exercise sits in its own `.mdx`, just above "Check yourself". Editing a lesson and its exercise is one file, and content tests validate it.
- **B. In the lesson's frontmatter, like the track quizzes.** Fine for multiple choice, but awkward for multi-line broken JSON, SQL setup and expected rows.
- **C. One code file mapping every lesson to its exercise.** Quick, but exercises drift away from the lessons they belong to.

**A constraint found while designing:** lesson pages render MDX with `next-mdx-remote` v6, which blocks JavaScript expressions in MDX by default. So `<TrySql tasks={[...]} />` would be stripped. The exercise is therefore written as a fenced code block whose language is `tryit`, holding YAML. The lesson page's `pre` component sees `language-tryit`, parses the YAML on the server, validates it with a Zod schema, and renders the client "Try it" component with the parsed data. This needs no remark plugin and leaves the JS blocking on.

## How it looks and behaves

The mockup is the reference.

- **Placement.** A `## Try it` heading followed by the `tryit` block, placed between "In real code" and "Check yourself". The existing content test that requires "In real code" before "Check yourself" still holds.
- **The box.** It has a bordered card with a header: a small "TRY IT" kicker, the exercise title, and a "Pick" or "Type" tag on the right. Below the header are the task, the input, the buttons and the feedback.
- **Feedback.** It goes in an `aria-live="polite"` region:
  - Right: accent colour, "Right." plus an optional one-line "why".
  - Wrong: the error colour, a short message, and a hint line in muted text.
- **Pick.** Questions are shown one at a time, with a "1 of 3" counter.
  - A wrong option is outlined in red with "Not quite. Try another." The learner can pick again.
  - The right option is outlined in the accent colour, with "Right." and the why. Then "Next question" appears, except after the last question.
- **Type.** A monospace textarea (or a single-line input where the answer is one line) with a "Check" button. Ctrl+Enter or Cmd+Enter also checks.
  - The input has `spellcheck="false"`, `autocapitalize="off"` and `autocorrect="off"`, because phone keyboards otherwise "fix" `GET` and `SELECT`.
  - "Show answer" appears after the second wrong check and fills the input with the model answer; it doesn't mark it right.
  - "Start over" appears where the input starts with text (the JSON exercise).
- **Multi-step type exercises** (lesson 5 routes, lesson 7 SQL) show a counter and a "Next task" button after a right answer.
- **Light and dark themes** use the site's existing tokens. It works at 375 px with no horizontal scroll; tables of SQL results scroll inside their own box if wide.
- **No state is kept** between page loads.

## Checkers

There are six kinds, each a pure function `(spec, input) => { ok: true, why? } | { ok: false, message, hint? }` in one module. They are unit-tested directly, with no React needed. On a wrong answer they report the first problem, in the order listed.

1. **pick.** `questions: [{ q, options[2..4], answer (index), why }]`, with 2 to 4 questions.
2. **request** (lesson 3). The spec gives the method, the path and the required headers, each as a name plus a value that must be contained.
   - The first non-empty line is `METHOD PATH [HTTP/1.1]`. The method is compared case-insensitively, the `HTTP/x` part is optional, and extra spaces are ignored.
   - Header names are case-insensitive, and values are checked case-insensitively for containment.
   - Extra headers are allowed.
   - Hints come in order: method, then path, then each missing header (the hint names the header's purpose, not its name).
3. **route** (lesson 5). There are several tasks, each `{ task, methods: [..], path, hint, why? }`. `methods` lists every method that is a fair answer, so a defensible `PATCH` is never marked wrong where `PUT` also fits (my call). The input is one line, `METHOD /path`.
   - The method is case-insensitive.
   - The path is compared exactly, after trimming and dropping one trailing `/`.
   - A full URL is accepted and reduced to its path.
4. **json** (lesson 6). `{ task, start, expect }`. The input starts as `start`.
   - Right when `JSON.parse` succeeds and the result deep-equals `expect`.
   - Valid JSON with a different value gets "It's valid JSON now, but the data changed".
   - Invalid JSON gets the hint for the first match among:
     - unquoted names
     - single quotes
     - a trailing comma before `}` or `]`
     - a generic "Look near where it stopped"
5. **sql** (lesson 7). `{ setup, tasks: [{ task, answer, hint, ordered? }] }`. Each check builds a fresh in-memory database from `setup`, so nothing a learner does can break later tasks.
   - Only one statement is allowed, and it must start with `SELECT` or `WITH` (case-insensitive, ignoring a trailing `;`). Anything else gets "Only SELECT queries here" without running.
   - It runs the learner's query and the model `answer` and compares row values only. Column names and aliases are ignored, but the column count must match. Rows are compared as sorted lists unless `ordered: true`.
   - A database error is shown as "The database couldn't run that" plus the engine's message.
   - The learner's result table is always shown, right or wrong.
   - On wrong rows the message says "you got N rows, expected M" when the counts differ; otherwise it shows the task's hint.
6. **cookie** (lesson 8). `{ task, name, required: ["HttpOnly", "Secure", "SameSite"], sameSite: ["Lax", "Strict"] }`.
   - An optional leading `Set-Cookie:` is accepted.
   - It must have `name=<any non-empty value>`.
   - Attributes are split on `;`, with case-insensitive names. `SameSite` must have one of the allowed values.
   - Order doesn't matter, and extra attributes such as `Path=/` or `Max-Age` are allowed.
   - The hint names the first missing protection by what it does, for example "Scripts on the page can still read this cookie."

## The exercises

The builder writes the exact wording in the lessons' voice: short sentences, plain words, and the library example where it fits. Every answer must follow from facts the lesson itself states. Lessons are not edited to support an exercise (my call): if an example below isn't backed by its lesson, swap it for one that is. The pick examples for lessons 1, 2, 9 and 10 are illustrations, not requirements.

| Lesson | Kind | Exercise |
|---|---|---|
| 1 How the internet works | pick | 3 questions on the order and roles of a page load, such as "What happens first?" between DNS lookup and connecting |
| 2 Client and server | pick | 3 short scenarios: which is the client, which the server, what a port picks |
| 3 HTTP requests and responses | request | "Write the request that reads book 7 from library.example and asks for JSON." |
| 4 Status codes and headers | pick | "Which code fits?" with 3 scenarios: 404, 201, 500 (as in the mockup) |
| 5 REST APIs | route | 3 tasks: list all books (`GET /books`), delete book 3 (`DELETE /books/3`), change book 2's title (accepts `PATCH` or `PUT` /books/2; the why line explains the difference the lesson teaches) |
| 6 JSON | json | Fix the Lajja book from the mockup (unquoted name, single quotes, trailing comma) |
| 7 Databases and SQL | sql | Setup: exactly the lesson's `books` and `orders` rows, so results match the lesson's printed tables (my call). Task 1: titles before 1950 (2 rows). Task 2: a variation, not a copy of the lesson's JOIN: the customers who ordered Gitanjali (JOIN plus WHERE, 2 rows) |
| 8 Authentication and sessions | cookie | "Write the Set-Cookie line for a session token that scripts can't read, only goes over HTTPS, and isn't sent from other sites' forms." |
| 9 Caching | pick | 3 "Should this response be cached?" cases, for example a public book list (yes), a user's own account page (not in a shared cache), the result of a POST (no) |
| 10 Deploying | pick | 3 "Secret, setting or code?" cases: database password, port number, a route handler |

## SQL engine

- Add `sql.js` as a pinned dependency of `apps/web` (exact version, no caret).
- Serve its `sql-wasm.wasm` from the site itself at `/sql/sql-wasm.wasm`, not from a CDN. Commit the file under `apps/web/public/sql/`. A test asserts it is byte-for-byte equal to `node_modules/sql.js/dist/sql-wasm.wasm`, so a version bump without a copy fails CI.
- Loading:
  - The SQL exercise first shows only the task intro, a "Start the database" button, and a note with the download size.
  - Pressing the button runs a dynamic `import("sql.js")` with `locateFile` pointing at `/sql/`, so the engine's JS is a separate chunk loaded only then.
  - Show "Downloading…" while it loads. If the download fails, show "Couldn't download. Try again" and re-enable the button.
- There is no Content-Security-Policy restriction today (only `frame-ancestors`). If one is added later, it will need `'wasm-unsafe-eval'`.

## Content tests

These extend `apps/web/src/lib/content.test.ts`:

- Lessons 1 to 10 each contain exactly one `tryit` block, placed after `## In real code` and before `## Check yourself`, under a `## Try it` heading. The welcome contains none.
- Each block parses as YAML and passes the Zod schema for its kind. The kind per lesson matches the table above.
- Every model answer passes its own checker:
  - For pick, the answer index is in range.
  - For request, route and cookie, the model answer, built from the spec, checks ok.
  - For json, `start` must fail and `expect` must pass.
  - For sql, every `answer` runs against `setup` in sql.js under Node and returns at least one row.

## Strings

New UI strings go in `en.json` under `try.*`:
- the kicker
- Pick and Type
- Check, Show answer, Start over, Next question, Next task
- the counter
- Right, Not quite
- the SQL loading strings

Exercise text lives in the lessons.

## Left to the builder

- Component and file names, and how the six checkers are split across files.
- Whether pick reuses parts of the track `PracticeQuiz` (it shows all questions at once; this shows one at a time).
- Exact question wording, hints and "why" lines, within the rules above.
- How the YAML is parsed. `gray-matter` already brings a YAML parser.
- Small visual details, matching the mockup and the site's tokens.

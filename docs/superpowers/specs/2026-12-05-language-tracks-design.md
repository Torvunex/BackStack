# Language tracks and the track exam: design

Date: 2026-12-05 · Status: draft for owner approval · Area: `content/`, `apps/web`,
`apps/api`, the judge (Plan 2)

## Intent and why

The Foundation course (11 language-neutral lessons) teaches what a backend *is*. The
original design (`2026-12-03-backstack-design.md`, step 3) then forks: the learner
picks **Node.js/TypeScript** or **Python** and learns to *build* backends in it. This
document is the course map for those two tracks and the exam that ends them. It is
written now so the web redesign and the Lab (Plan 2) are built for the whole course,
not just its first part.

What a learner should be able to do at the end of a track (owner's words, summarised):
**pass an exam by building a real project**. Passing the exam unlocks other languages.

## Goals

1. Two tracks, Node.js/TypeScript and Python, with **the same lesson list, topic for
   topic**; only the code differs.
2. Each lesson is **one file per topic** (owner chose approach A) with code blocks per
   language; the page shows the learner's track.
3. Each section ends with a **Lab challenge**; the track ends with an **exam project**
   judged automatically by the Lab's judge.
4. **Switching:** a learner may switch tracks freely while they are in Section 1
   (T1–T4). The lock starts the first time they **complete** (not skip) any lesson from
   Section 2 onward (T5–T17) while a track is chosen. After that, the other track stays
   locked until they pass their track's exam. Progress in a track they left is kept.
5. Adding a third language later means adding its code blocks, a runner image and a
   `languages.<lang>` entry in each challenge spec, not writing a new course.

## The course map

Each lesson: about 10–15 minutes, the same shape as Foundation lessons (goal line,
short sections, code, a "try it" step), and ends with a **practice quiz** of 2–4
multiple-choice questions (ungraded, no XP; instant feedback; see "My calls").

**Stack the tracks teach** (my call, matching what the judge runner already uses):

| | Node.js/TypeScript | Python |
|---|---|---|
| Runtime | Node 24 LTS, TypeScript run with `tsx` | Python 3.13 |
| Web framework | Express 5 | FastAPI (served by Uvicorn) |
| Validation | Zod | Pydantic (built into FastAPI) |
| Database driver | `pg` | `psycopg` 3 |
| Password hashing | `argon2` | `argon2-cffi` |
| Loading `.env` | `tsx --env-file` (built in) | `python-dotenv` |
| Tests | Vitest + Supertest | pytest + FastAPI `TestClient` (its HTTP client, `httpx`, must be installed) |

Database: **PostgreSQL**, same as the judge's sandbox. Locally, learners use a free
hosted Postgres (e.g. Neon) so nobody has to install a database server or Docker on a
cheap laptop; the lesson shows how to get a connection string.

### Section 1: Getting started (switching allowed until this section is finished)

| # | Lesson | Goal: the learner can… | Builds |
|---|---|---|---|
| T1 | Your tools | install the runtime and an editor, use a terminal, run a first script | `hello` script |
| T2 | Language essentials | use variables, functions, `if`/loops, lists and objects/dicts, read an error message | small exercises |
| T3 | Working with data | turn JSON into data and back, handle errors (`try`/`catch` vs `try`/`except`), use modules and packages (npm vs pip + venv) | a script that reads a JSON file |
| T4 | Your first server | start a framework server on a port, answer `GET /health`, call it with a browser and `curl` | health-check server |

**Section challenge:** `01-health-check` (Plan 2): `GET /health` → 200
`{"status":"ok"}`, unknown path → 404.

T2 and T3 are written for someone who has never coded (the interview's "None yet"
answer). They teach only what the track needs, not a full programming course.

### Section 2: Building an API

| # | Lesson | Goal | Builds |
|---|---|---|---|
| T5 | Routes and methods | map GET/POST/PATCH/DELETE and paths, path and query parameters | routes for a todo list |
| T6 | Request bodies and validation | read JSON bodies, validate them (Zod / Pydantic), reject bad input with 400 | `POST /users` with checks |
| T7 | Status codes and errors done right | return 201/204/404/409 on purpose; one error handler with a consistent `{ "error": ... }` shape | full in-memory todo API |

**Section challenges:** `02-echo-json`, `03-validate-input`, `04-todo-crud` (Plan 2).

### Section 3: Data that lasts

| # | Lesson | Goal | Builds |
|---|---|---|---|
| T8 | Connecting to a database | connect with a connection string from an env var, run queries from code, **parameterised queries** (why string-building SQL is dangerous) | `notes` saved in Postgres |
| T9 | Designing your tables | create tables with a schema file, keys and relations (`users` → `notes`), simple migrations | schema for users and notes |

**Section challenge:** `05-persist-notes` (Plan 2).

### Section 4: Users and safety

| # | Lesson | Goal | Builds |
|---|---|---|---|
| T10 | Sign-up and passwords | hash passwords (argon2), never store or log them, unique emails → 409 | `POST /signup` |
| T11 | Sign-in and protecting routes | issue a random session token stored (hashed) in the database, read it from `Authorization: Bearer`, return 401/403, show each user only their own data | `POST /login`, protected `/notes` |

**Section challenge (new):** `06-protected-notes`: sign up, log in, create a note with
the token, list notes; no token → 401; another user's note → 404.

### Section 5: Ready for the real world

| # | Lesson | Goal | Builds |
|---|---|---|---|
| T12 | Testing your API | write automated tests for routes (Vitest + Supertest / pytest + TestClient) | tests for the notes API |
| T13 | Config, logs and deploying | settings from env vars, useful logs, deploying to a free host (Render) | the notes API live |

No section challenge: Section 5 prepares for the exam.

### Section 6: Going further

Added at the owner's request after comparing the map with a typical backend API
guide. These are things every real API meets; they build directly on the notes API.

| # | Lesson | Goal | Builds |
|---|---|---|---|
| T14 | Lists: paging, sorting, filtering | return big lists in pages (`?limit=&cursor=`), sort and filter safely (only allowed columns, still parameterised), and say how to get the next page | paged `GET /notes` |
| T15 | Roles and access control | add a `role` (`user` / `admin`) to users, check permissions in one place, 401 vs 403, an admin-only route | `GET /admin/users` for admins |
| T16 | Versioning your API | why APIs change, `/v1` vs `/v2` side by side, what counts as a breaking change, announcing and retiring an old version | `/v2/notes` with a new field |
| T17 | Password reset and change | a reset flow: single-use random token stored hashed, 30-minute expiry, the same reply whether or not the email exists, sign out everywhere after a reset; changing a password needs the current one | `POST /password/forgot`, `/password/reset`, `/password/change` |

T17 "sends" the reset email by printing the link to the server log (a fake mailer),
so learners need no email account; the lesson explains what a real email service
adds.

**Section challenge (new):** `07-admin-and-paging`: `GET /notes?limit=2` returns 2
notes and a `next` cursor that returns the rest; a normal user calling
`GET /admin/users` → 403; an admin → 200. (Password reset isn't judged: the judge
can't read an email.)

The exam stays as described below and does not test Section 6; the exam opens at any
time anyway. Section 6 sits before the exam row on the map, marked "recommended".

### The track exam: "Notes API"

One language-neutral challenge spec (`content/challenges/exam-notes-api/`), judged the
same way in both languages. Nothing in it is new: it combines challenges 01–06.

- `GET /health` → 200 `{"status":"ok"}`.
- `POST /signup` `{email, password, name}` → 201 `{id, email, name}`; invalid → 400;
  duplicate email → 409; the password is never returned.
- `POST /login` → 200 `{token}`; wrong password → 401.
- With `Authorization: Bearer <token>`: `GET /notes`, `POST /notes` (201),
  `GET /notes/:id`, `PATCH /notes/:id`, `DELETE /notes/:id` (204). Without a token →
  401; another user's note → 404; bad input → 400.
- Database checks: notes are stored in the `notes` table with the right `user_id`;
  the `users` table does not contain the plain password.
- **What the learner hands in:** several files (up to 10 files, 64 KB in total, the
  Plan 2 cap): their server code plus a `schema.sql`. The judge runs the learner's
  `schema.sql` on the empty sandbox database before starting the server, so the exam
  tests the table design T9 teaches. The statement fixes the names the judge checks
  (`users(id, email, password_hash, name)`, `notes(id, user_id, text)`); extra columns
  are allowed.
- **Packages:** only the stack table's libraries, preinstalled in each runner image;
  no installs at run time (as in Plan 2). argon2 runs with its library defaults, which
  fit the 256 MB sandbox limit.
- **When it opens:** as soon as a track is chosen. No lessons or challenges are
  required first; the exam itself is the proof. The exam page recommends finishing the
  track first and shows the learner's progress.
- **Pass:** every required check passes. **Retries:** unlimited. Feedback shows which
  checks failed and why (tests are visible, as in Plan 2).
- Passing awards a one-time XP bonus (100 XP, my call) and records
  `exam_passed_at` for that track, which unlocks the other track.

**Judge requirement this adds to Plan 2:** a test must be able to **capture a value
from an earlier response** (the token, a note id) and use it in later requests (a
header, a path). Plan 2's `HttpTest` sends independent requests, so its spec needs a
small extension (e.g. `capture: { name: "$.token" }` and `{{name}}` substitution).
The exam also needs Python support in the judge (Plan 2 is Node only; Python is
spec step 4).

Until the judge runs Python and supports captures, the exam page shows "coming soon"
for that track; the lessons can go live before it. The same applies to the section
challenges for Python learners: until the judge runs Python, each challenge shows
"Python checking is coming soon", with the statement still readable. The Python track
launches with its lessons anyway.

## How this is split into work

This document is approved once; the work is then three separate plans, in this order:

1. **Judge changes** (amend the unbuilt Plan 2 before it starts): multi-file
   submissions with a learner `schema.sql`; value capture between tests; challenges
   `06-protected-notes` and `07-admin-and-paging`, and the exam spec. Node only.
2. **Track content**: the 17 lessons (both languages, quizzes), checked by a content
   test (every `<Code>` has both languages; frontmatter valid; quizzes valid).
3. **Track system**: the `user_tracks` table and endpoints, `/learn` track cards,
   `/learn/track/<slug>`, `<Code>`/`<Only>` components, sidebar progress, the exam
   page.

**Python in the judge** (runner image, Python reference solutions) stays a later plan,
as in the original spec (step 4).

## Content format (approach A)

```
content/tracks/
  01-your-tools/en.mdx
  02-language-essentials/en.mdx
  …
  13-config-logs-deploying/en.mdx
```

- Frontmatter, like Foundation: `slug`, `order`, `section` (1–6), `title.en`,
  `summary`, `estimatedMinutes`, optional `challenge` (a challenge slug), `quiz`
  (questions with options, the correct option, and a one-line explanation).
- Inside the MDX:
  - `<Code node>…</Code>` and `<Code python>…</Code>`: the same example in each
    language. Every code example must have both (a content test enforces this).
  - `<Only node>…</Only>` / `<Only python>…</Only>`: short prose that only applies to
    one language (npm vs pip, async in Node). Used sparingly.
- Track lessons need a signed-in user, like every lesson except `00-welcome` (the
  redesign's sign-in gate applies to `/learn/track/<slug>`). The page renders only the
  learner's track. A signed-in learner who hasn't chosen a track sees a "Choose your
  track" prompt at the top instead of the lesson, with the two track cards.
- `bn.mdx` translations can be added later per topic, covering both languages at once
  (no Bengali now, as for the redesign).

## Where tracks appear in the site

- `/learn` lists Foundation, then **"Choose your track"** with two cards (Node.js /
  Python): one line each on what it's good for, the same 17 lessons, about 4 hours.
  After a choice, `/learn` shows the chosen track's sections; the other card shows
  "Switch" (inside Section 1) or "Unlocks after your exam".
- The sidebar's "Your progress" shows the current track and its progress after
  Foundation.
- Choosing a track does not require finishing Foundation (a learner who knows the
  concepts can start), but the track's T1 links back to Foundation for anyone who
  skipped it.
- The interview's start choice is unchanged; a future version may suggest a track.

## Data (API)

- `user_tracks`: `user_id`, `track` (`node` | `python`), `chosen_at`,
  `committed_at` (nullable), `exam_passed_at` (nullable); PK (`user_id`, `track`).
  The **current** track is the one most recently chosen.
- `committed_at` is set on the current track the first time the learner completes a
  T5–T17 lesson while it is current. Skips never set it. Lessons completed before any
  track is chosen don't set it either; it is set at the next T5–T17 completion.
- Switching rule, enforced by the API: choosing a new track is allowed if the user has
  no track, or the current track has no `committed_at`, or any track has
  `exam_passed_at`. Otherwise 409 `{error: "Finish your track's exam to unlock
  another language"}`.
- Track lessons can be marked skipped with the redesign's skip mode, like Foundation
  lessons.
- Track lesson progress reuses `lesson_progress` with slugs prefixed `track/`
  (e.g. `track/05-routes-and-methods`), since lesson content is shared across both
  languages. Because lesson slugs are shared, completed lessons carry over if the
  learner switches early (my call: the concepts are the same).
- Endpoints: `GET /api/v1/tracks/me`, `PUT /api/v1/tracks/me {track}`.

## Non-goals

- Writing the full lesson text in this step: this document is the map. Full lessons
  are written after the map is approved (the next step), Node and Python together.
- Languages beyond Node.js/TypeScript and Python (the format leaves room).
- Bengali for track lessons.
- Videos for track lessons (Foundation has video slots; tracks may get them later).
- Paywall decisions (which tracks or challenges are paid): spec step 5.
- Certificates (paid feature in the original spec; the exam's `exam_passed_at` is
  what a certificate would be issued from later).
- A full "programming from zero" course beyond T2–T3.

## Anti-goals

- The two tracks drifting apart (a topic explained in one language but not the other).
- An exam that tests anything the track didn't teach and practise.
- An exam failure with no explanation of what to fix.
- A learner stuck in the wrong language because of an early wrong choice.
- Lessons that need paid tools or a powerful computer.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | One file per topic, code blocks per language | Explanations written once and can't drift; translation and new languages cheap. Some prose must stay neutral. |
| B | One file per topic per language | More natural per language, but every explanation is written and fixed twice and drifts. |
| C | Fully separate courses per language | Ruled out: breaks "same lesson list". |

## Decided by the owner

- Tracks follow the same lesson list; only code differs.
- Track ends with an exam; passing unlocks other languages.
- The exam is building a project, checked by the Lab.
- Early switching allowed (until Section 1 is finished).
- Approach A (one file per topic).

## My calls (owner can override)

- 17 lessons in 6 sections; the topics and order above. Section 6 ("Going further")
  was added at the owner's request; its topics are my picks from their reference.
- Challenge `07-admin-and-paging` for Section 6; the exam does not test Section 6.
- T17 uses a fake mailer that prints the reset link.
- Frameworks and libraries in the stack table; PostgreSQL with a free hosted database
  for local practice.
- Bearer-token sessions in the tracks and exam (simpler for beginners and for the judge
  than cookies; Foundation lesson 08 explains both).
- Practice quizzes at the end of each lesson: ungraded, no XP.
- Plan 2's five challenges become the track's section challenges; one new challenge
  (`06-protected-notes`) and the exam are added.
- 100 XP for passing the exam.
- The switching lock starts at the first completed Section 2+ lesson; skips never lock.
- Track lessons need sign-in, like Foundation lessons.
- The exam is open as soon as a track is chosen; nothing is required first.
- The learner submits several files including their own `schema.sql`; fixed table and
  column names are given in the exam statement.
- The Python track launches before the judge runs Python, with its challenges and exam
  marked "coming soon".
- Captures and multi-file submissions are added to Plan 2 before it is built; Python
  in the judge stays a later plan.
- Switching early keeps completed lessons.
- Choosing a track doesn't require finishing Foundation.

## Left to the builder

- Lesson wording, examples, quiz questions (within each lesson's goal).
- Exact `estimatedMinutes` per lesson.
- The precise capture syntax in the challenge spec.
- Track card copy and the "Choose your track" layout (within the redesign's style).

## Notes for the judge plan (from writing the lessons)

Constraints the written lessons put on the Lab's challenges and exam:

- `04-todo-crud`: T7 answers 409 for a duplicate title (compared case-insensitively). The challenge must expect that, or never create two todos with the same title.
- `05-persist-notes`: keep the simple `notes(id serial, text)` table created by the spec's `schemaSql` (T9's own schema adds a required `user_id`).
- Exam: `GET /notes` returns a plain array. `07-admin-and-paging` expects T14's `{items, next}` shape and a learner `schema.sql` that includes `role` with its check constraint. The exam statement must spell out the PATCH body and answer (T13 shows PATCH/DELETE).
- Entry files: Node `server.ts` (importing `./app` and `./config` without extensions, run with tsx); Python `main.py` (importing `config`).
- Check the status and the presence of the `error` key, never the message text (Zod and Pydantic word errors differently).
- Don't test: bodies over 100 KB, hex or exponent ids (`0x1`, `1e3`), `null` in PATCH bodies, `?done=1`, wrong-method status (FastAPI 405 vs Express 404), trailing slashes.
- The Python runner image must preinstall `python-dotenv` (lessons load `.env` with it); `httpx` is only for learners' own tests.

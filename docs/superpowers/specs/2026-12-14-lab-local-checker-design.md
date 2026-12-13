# Lab, part 1: challenges and the checker on the learner's computer

## Intent

The senior developer review found the biggest gap: learners only read. "Try it" lets them recognise right answers in the page. The Lab makes them **build the server themselves** and get a clear verdict on it. That fixes the "freeze on a blank file" problem, which the owner has had personally.

The track lessons already promise seven challenges that grow one project: 01-health-check, 02-echo-json, 03-validate-input, 04-todo-crud, 05-persist-notes, 06-protected-notes and 07-admin-and-paging. Today the sidebar shows the Lab as "Soon", and nothing checks anything.

## Decided by the owner

- **Learners choose where their code is checked:** on their own computer, or on BackStack's server. Both options will exist.
- **Code reaches the server with the same command** plus a flag (`--server`), not by drag-and-drop or a GitHub link. Git isn't taught until track lesson 13, after challenges 01–07.
- **The order:** the computer checker is built first (this document). The server checker is part 2, with its own design.

## Goals

- A learner opens a challenge on the Lab page, copies one command and runs it in their project folder. They see each check pass or fail in plain words.
- A full pass is saved to their account and shows on the Lab page. XP was removed from the product earlier, so a pass earns no points.
- The challenges are written once, in a form that part 2's server checker will run unchanged, so a challenge gives the same verdict wherever it runs.
- It works for the Node track and the Python track. The checker only starts the server and sends HTTP requests; it doesn't care what language the server is written in.

## Non-goals (part 1)

- The server checker, uploads, containers, the rented machine.
- Certificates or "verified" passes. Passes from the learner's computer are honest effort.
- New challenges beyond the seven the lessons promise.
- Bangla strings for the Lab page. Only `en` exists today.

## Anti-goals

- **A correct server is reported as failing.** This is the worst outcome, as it was for "Try it": a beginner will believe the checker over themselves. Every check must follow what the lesson and the challenge statement say, and nothing stricter. Examples: extra keys in a body are allowed, key order is ignored and header case is ignored.
- **A failure the learner can't act on.** Every failed check says what was sent, what was expected and what came back, for example: `GET /nope should answer 404, got 200`.
- **Damage to the learner's own data.** Challenges 05–07 need a database, and the checker must never wipe the database the learner builds in with. See "Database challenges".
- **Hanging or leaving a stray server running.** The checker always stops the server it started, including on Ctrl+C, a crash or a timeout.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | A command-line checker on the learner's computer, published to npm, that starts their server and sends the challenge's requests. Results are linked to their account. | Free, ships fast and runs offline. A pass can be faked, which is acceptable until certificates exist. |
| B | Checker in the web page calling `http://localhost` | No install, but browsers block or limit pages that call localhost (CORS, private network access), and the page can't start or stop the server. |
| C | The server checker first | The verdict is trustworthy, but it needs a rented machine, a sandbox and weeks of work before anyone gets a result. This is part 2. |

## What the learner sees

**The Lab page** (`/lab`, sign-in required like the lessons):
- The seven challenges in order. Each shows its title, which track lesson it follows, and a status: not started or passed. Every challenge is always open; "after lesson N" is a guide, not a lock.
- Opening a challenge shows its statement:
  - what to build;
  - the exact routes, statuses and bodies it checks;
  - how its database is prepared (05–07);
  - the help level (below);
  - the command, with a copy button: `npx backstack-lab check 01-health-check`.
- The sidebar's "Lab · Soon" becomes a working "Lab" link. The "Coming soon: a Lab challenge" sections in track lessons 04, 07, 08, 09, 11 and 17 become "Lab challenge" sections that link to the challenge.

**Help fades across the seven challenges:**

| Challenges | Help level | What the learner gets |
|---|---|---|
| 01–02 | Starter | A starter file with clearly marked blanks (`// TODO`) to fill |
| 03–05 | Hints | Two or three hints, hidden until "Show hint" |
| 06–07 | On your own | The statement only |

**The command** (`backstack-lab`, my call for the npm name because `backstack` is taken; `backstack-lab` was free when checked):

```
npx backstack-lab check 01-health-check
```

1. It finds how to start the server the way the lessons do, and prints the command it chose. *(My call: the lessons never add a `start` script, so the checker follows the lessons rather than changing them.)*
   - `--start "<command>"` always wins.
   - Node: the `start` script in `package.json` if there is one; otherwise `npx tsx server.ts`, with `--env-file=.env` added when a `.env` file exists (lessons 04 and 08).
   - Python: `main.py`, run with the project's `.venv` Python if the folder has one (`.venv\Scripts\python.exe` on Windows, `.venv/bin/python` elsewhere). Otherwise it uses `py` on Windows or `python3` elsewhere, falling back to `python`.
   - If none of these fits, it says what it looked for and shows a `--start` example.
2. It picks a free port, sets `PORT` (and `DATABASE_URL` for 05–07), starts the server and waits until it answers, for up to 20 seconds.
   - If it doesn't answer in time, the checker says so, tells the learner to check that the port comes from `PORT`, and shows the last lines the server printed.
3. It runs the challenge's checks in order and prints one line for each, passed or failed, with what was expected and what came back.
4. It stops the server, then prints a summary: `5 of 6 checks passed`.
5. On a full pass it offers to save the result:
   - The first time, it links this computer to the learner's account: it prints a short code and a link to `/lab/link`, where the signed-in learner confirms it.
   - It keeps a token in the learner's home folder. Later passes are saved without asking.
   - Saving can be skipped with `--no-save`.

`npx backstack-lab list` lists the challenges, and `npx backstack-lab logout` forgets the token.

## Database challenges (05–07)

Lesson 08 has the learner make a free Neon database and put its address in `.env` as `DATABASE_URL`. The checker must not touch that database.

- **My call:** the checker needs a separate database just for the Lab.
  - It reads `LAB_DATABASE_URL` from `.env` or the environment, and gives the server that value as `DATABASE_URL`.
  - The challenge statement explains how to make one: a second database in the same Neon project, about one minute's work.
  - If `LAB_DATABASE_URL` is missing, the checker stops before starting anything and says what to do.
- The checker clears that database and sets up the challenge's tables before the run. Each statement says exactly what it creates. 05 makes the simple `notes` table, as lesson 09 already promises.
- **Safety checks** *(my call)*:
  - The checker refuses if `LAB_DATABASE_URL` points at the same database as `DATABASE_URL`.
  - It gives the server `LAB_DATABASE_URL` as `DATABASE_URL` in its environment. Both ways the lessons read `.env` keep an existing environment value (`--env-file` and `load_dotenv()`), so the server uses the Lab database.
  - The first check of 05–07 confirms this: it creates one note through the server and looks for it in the Lab database. If the note isn't there, the checker stops with "Your server is saving to a different database than LAB_DATABASE_URL" and the likely cause, `load_dotenv(override=True)` or a hard-coded address.
- **The tables are exactly the ones the lessons teach** *(my call)*:
  - 05: the simple `notes` table from lessons 08–09.
  - 06: `users`, `sessions` and `notes` with `user_id` (lessons 09–11).
  - 07: adds `created_at` and `users.role` (lessons 14, 15 and 17).
  - The checker creates them, so the learner's server must not need to. Each statement shows the SQL.
- **The admin user for 07:** the checker signs up a user through the server, then makes it an admin with one SQL update on the Lab database, as lesson 15 does by hand. The checker is a Postgres client for this setup work only.
- The first time a database is used, the checker asks once for confirmation, by name: "This will erase everything in database `<name>` on `<host>`. Type yes." It remembers the answer for that database only.

## How the checks are written

- **The lessons are the contract** *(my call)*:
  - Routes, body keys, statuses and query names are copied from the lesson code each challenge follows: lessons 04, 07, 08, 11, 14, 15 and 17.
  - Where a lesson leaves a detail open, the check accepts every reasonable answer.
  - Lesson text is edited only to remove a real ambiguity, and the plan lists each edit.
- One file per challenge in `packages/challenges/` (new workspace), written as data:
  - each check is a request (method, path, headers, body);
  - plus the expectations: status, body checks such as "has key", "equals", "array length" or "matches the earlier response", and headers;
  - steps can reuse values from earlier responses, such as an id or a token.
- The same files drive the statement on the Lab page (routes and expectations listed from the data), so the page and the checker can't disagree.
- Each challenge comes with **a reference solution in Node and one in Python**. Tests run the checker against both, and every check must pass. The tests also run it against a few deliberately broken versions, and the right checks must fail with the right message.
- Part 2's server checker will load the same files.

## Website and API changes

- **API:**
  - New table `lab_passes` (user, challenge slug, challenge version, first passed at, where: `local`), which needs a migration. *(My call: each challenge file has a version number. A pass is kept if the checks are tightened later, and the version is recorded so part 2 can tell.)*
  - New table `lab_devices` (user, token hash, created, last used) for the linked computers.
  - Endpoints:
    - start a link (returns a code);
    - confirm a link (signed in);
    - exchange the code for a token (polled by the command);
    - record a pass (token);
    - list my passes (signed in).
  - XP for a challenge's first pass only. Tokens are stored hashed, the same way sessions are.
- **Linking a computer** *(my call)*:
  - The code is 8 characters, works once and expires after 10 minutes.
  - The command checks every 2 seconds whether the link was confirmed.
  - At most 5 codes can be waiting per account.
  - One account can link several computers.
  - The Lab page lists linked computers, each with a "Remove" button that revokes it.
  - Tokens are 32 random bytes, stored hashed like sessions.
- **Web:** the `/lab` page, each challenge's page, `/lab/link`, the sidebar link, and the updated lesson sections.

## The command's package *(my call)*

- `packages/lab-cli` in this monorepo. It bundles the challenge files, so the published package doesn't depend on the monorepo.
- It talks to the live API by default. `BACKSTACK_API_URL` points it at `http://localhost:4000` for development and tests.
- It needs Node 20 or newer, since learners may have an older Node than the track's Node 24.

## Constraints

- The Node version is the one the track teaches (Node 24). The command must run on Windows, macOS and Linux, and Windows matters most: the owner's own machine is Windows.
- Rate limits like the rest of the API apply to the record-a-pass and link endpoints.
- Publishing `backstack-lab` to npm needs the owner's npm account. The owner publishes it, or approves the publish, when the work is merged.
- Neon migrations follow the existing routine (the owner runs them with the direct URL).

## Left to the builder

- The exact checks for each challenge, taken from its lesson and listed in its statement.
- How the checker waits for the server to be ready (polling a path, or waiting for the port).
- The exact layout of the Lab pages, following the existing site style.

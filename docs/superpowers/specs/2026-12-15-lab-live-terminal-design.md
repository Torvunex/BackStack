# Lab live terminal: design

Date: 2026-12-15. Branch: `feat/lab-live`. Builds on the Lab, part 1 (`2026-12-14-lab-local-checker-design.md`).

## Intent

A learner runs `npx backstack-lab check 03-validate-input` on their own computer. Today the challenge page knows nothing until the final pass is saved, so the page and the terminal feel like two separate tools and the learner guesses whether anything happened.

The challenge page gets a terminal window, in the style of the home page's sliding terminal, that is **connected to the learner's linked computer**. While the command runs, each check shows up in the window as it finishes. When it ends, the window shows the result and the page shows the pass.

## Goals

- Checks appear on the challenge page within about two seconds of finishing on the computer.
- The window slides between three states, like the home page terminal: **Run it**, **Running**, **Result**.
- Nothing else about the Lab changes. Checking, passing and saving a pass work exactly as before, and a broken or unreachable live connection never breaks a check.
- Honest wording: a linked computer is "linked", never "online". The page cannot know that a computer is on.

## Non-goals

- Not a real terminal. The page cannot type into, start or stop anything on the computer.
- No history of runs, only the latest run per challenge.
- No code, file or server log ever leaves the computer. Only check names, pass or fail, and the checker's own message.
- No live view for a computer that is not linked yet (see the first run, below).
- No WebSockets or server-sent events.

## Anti-goals

- A slow or sleeping API must never make `backstack-lab check` slower or fail.
- No fake "connected" light and no invented activity.

## How it works

**CLI.** `runChallenge` (packages/challenges) gets an optional `onCheck(check, index, total)` callback, called as each step finishes (skipped steps included). In `runCheck` (packages/lab-cli), when the computer already has a token and `--no-save` is not set, the CLI reports the run to the API:
`PUT /api/v1/lab/runs/:challenge` with the full state each time: `{ version, status: "running" | "passed" | "failed" | "stopped", checks: [{ name, ok, message }] }`. Sending the full state every time keeps it idempotent: no ordering problems, a lost request is repaired by the next one. Sending is best effort: each call has a 3 second timeout, and after the first failure the CLI stops trying for this run and prints nothing extra.

**API.** New table `lab_runs`, one row per (user, challenge): `userId`, `challenge`, `deviceId`, `version`, `status`, `checks jsonb`, `startedAt`, `updatedAt`. The PUT upserts it, so the table never grows. Auth is the device bearer token, as for `/passes`. Limits: at most 30 checks, `message` cut to 300 characters, names must match the challenge's real step names. Rate limited per device (60 per minute). `GET /api/v1/lab/runs/:challenge` is for the signed-in owner only and returns the row plus `deviceName`. A `running` row not updated for 2 minutes is returned as `stopped` (the command was closed). Migration `0004_lab_runs.sql`.

**Web.** A client component `LiveTerminal` replaces the plain command box on the challenge page. The page already knows the challenge's step names, so unfinished checks show as pending. While the tab is visible it polls the GET route, every 1 second while a run is `running` and every 3 seconds otherwise; it stops when the tab is hidden. When a run finishes as `passed` it calls `router.refresh()` so the Passed tag and date appear. Reduced motion: no sliding, the panes swap instantly.

**Who sees what.**
- Linked computer, signed in: the live window. The first pane says `Linked: <device name>. Run the command and the results show here.`
- Signed in, no linked computer: the command pane plus a short note that the first pass links a computer and every run after it shows here live.
- Signed out: not possible on this page (it needs an account already).
- Any viewer, before any run: the command pane, plus the challenge's real check names as an **Example**, labelled as such.

**The first run.** A computer links when the learner first passes (existing flow), so the first run is not live; every run after it is. Asking to link before the first run is a separate, later decision.

## Approaches considered

1. **Polling (chosen).** The CLI writes to the API, the page polls. Works through the Vercel proxy and on Render's free tier, easy to test. Cost: up to a second or two of delay.
2. **Server-sent events or WebSockets.** Smoother, but the page's requests go through a Vercel rewrite to Render, where long-lived connections are unreliable, and the free tier sleeps. More to break for a gain nobody will notice.
3. **The page talks to the CLI directly on `localhost`.** Nothing leaves the computer, but browsers increasingly prompt for or block a public page reaching local servers, and it needs a server inside the CLI. Rejected for fragility.

## Constraints and risks

- The database change has to be applied to production by the owner (direct Neon URL, per the migration notes). Tests and local checks use Docker Postgres only.
- The CLI change needs a new `backstack-lab` version published by the owner. Older CLIs keep working, just without live results. The API change is additive.
- After a quiet period the API is asleep. The first poll or first report can be slow; the page shows its existing "waking up" style notice, and the CLI is unaffected because it never waits.

## Calls I made (change any of them)

- Polling intervals: 1 s running, 3 s idle.
- One row per user and challenge, kept until overwritten.
- `--no-save` also turns the live reports off, since it means "don't talk to my account".
- The "before any run" example is a static, labelled list of the real check names, not an animation.
- A run abandoned for 2 minutes is shown as stopped.
- A finished run is shown as a result only for 10 minutes; after that the window goes back to the command, with a one-line "Last run" summary.

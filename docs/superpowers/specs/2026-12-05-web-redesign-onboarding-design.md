# Web redesign and onboarding: design

Date: 2026-12-05 · Status: draft for owner approval · Area: `apps/web`, `apps/api`

## Intent and why

BackStack works (accounts, 11 Foundation lessons, XP, streaks, deployed), but it looks
like a scaffold. Before the Lab (Plan 2, Judge v1) is built, the owner wants the site to
feel **premium and smooth**, and to treat a learner as a person with a goal rather than
an anonymous reader:

1. Lessons need a free account. Visitors can still see the whole site and the course
   structure, so they know what they are signing up for.
2. Right after sign-up, a short **scripted chat "interview"** learns why they are here.
3. The interview ends by asking **how they want to start**, with a suggestion that
   fits their answers.
4. The whole site gets one consistent look and a motion system: animated buttons,
   smooth page changes, fast on cheap phones.

Doing this before the Lab means the Lab pages are built in the new style from day one.

## Goals

### G1. Lesson access

- Public (no account): `/`, `/learn`, `/learn/00-welcome` (a free preview), `/login`,
  `/register`.
- Every other lesson needs a signed-in user. The check runs **on the server** in the
  lesson page (`apps/web/src/app/learn/[slug]/page.tsx`): no user, then
  `redirect("/login?next=/learn/<slug>")`. The MDX is never sent to a signed-out
  visitor. The login page links to sign-up ("New here? Create a free account") with
  the same `next`, and vice versa, so the learner always comes back to the lesson
  they clicked. (Owner's decision: straight to the sign-in panel.)
- Which lessons are free is one list in one place (`FREE_LESSONS = ["00-welcome"]` in
  `apps/web/src/lib/access.ts`), not scattered `if`s.
- The course map, signed out: every lesson is listed and looks normal. **No lock
  icon or "locked" marking anywhere** (owner's decision); Welcome alone shows a small
  "Free preview" badge (emerald outline). Clicking any other lesson goes straight to
  sign-in as above. A banner above the list says "Create a free account to unlock
  every lesson, save your progress and earn XP" with a "Sign up free" primary button.
  The sidebar (G7) shows "Sign up free" and "Sign in".
- The course stays free. "Locked" means "needs a free account", nothing else.
- The API does not need to enforce lesson access: lesson content is served by the web
  app, and the progress API already requires a session.
- **Cookie present but the API can't be reached** (Render asleep, timeout, 5xx): this
  is its own state, not "signed out". `getUser()` in `apps/web/src/lib/session.ts`
  changes to return a three-way result: signed in (user), signed out (no cookie, or the
  API answered 401), or unknown (cookie present, API unreachable). For a locked lesson,
  "unknown" renders a "Waking up the server…" page that retries on its own (and has a
  Retry button) and never includes lesson content. It does not redirect to
  `/register`. `/learn` in the "unknown" state shows the course list without locks or
  the sign-up banner, plus a small "Couldn't load your progress" note. The onboarding
  redirect is skipped in the "unknown" state.

### G2. The welcome interview (`/welcome`)

A **scripted** conversation, no AI. Chat look: bot bubbles on the left, the learner's
answers as bubbles on the right, answer chips under each question.

- **When it runs (exactly once, automatically):** a signed-in user whose onboarding
  record does not exist yet is sent to `/welcome?next=<where they were going>`. The
  check happens in three places: right after sign-up or sign-in (`AuthForm`, using
  `onboarded` from the response), and on the server in `/learn` and
  `/learn/[slug]`. The last two catch existing users who are already signed in
  (sessions last 30 days) without waiting for their next sign-in.
- **"Offered" counts as done for redirecting:** when `/welcome` loads, the server
  creates the onboarding row with `offered_at` set (if it doesn't exist). From then on
  `onboarded` is true and the user is never redirected there again, even if they close
  the tab midway. They can still finish it later from the profile ("Redo the
  interview"). `completed_at` / `skipped_at` record how it ended.
- **Skippable at any step** ("Skip" in the step header). Skipping saves the answers
  given so far plus `skipped_at`, then goes to `next` (or `/learn`).
- **Exception:** if the learner arrived via a locked lesson (`next` points at a
  lesson), the interview still runs, but its final step's "Start from the first
  lesson" option is replaced by "Continue to <lesson title>", marked Suggested. They
  never lose their place.
- **Questions** (one at a time, header shows "n / 4" and an emerald progress bar):
  1. *What brings you here?* Get a backend job · School or university · Build my own
     app · Just curious · Something else… (opens a text field, max 200 characters).
  2. *How much coding have you done?* None yet · A little · I can write programs ·
     I've built a website or app.
  3. *How much time can you give each week?* About 1 hour · 2–4 hours · 5+ hours.
  4. *How do you want to start?* (see G3).
- After each answer: the answer appears as the learner's bubble, a short typing
  indicator (about 0.6 s), then the next bot message. A one-line bot reaction to some
  answers is allowed (copy is left to the builder) but must not add waiting.
- Back: a "Change answer" affordance on the previous answer bubble, or a simple Back
  control. Builder's choice, but answers must be changeable before finishing.
- The interview greets the user by display name.
- The interview's answers are saved once, at the end (or at skip). Leaving the page
  midway saves no answers (the row only has `offered_at`), and the interview is not
  offered automatically again.

**Look (approved mockup, `interview-site-match`):** the site's own neutral greys, plus
the single emerald accent, used only for the progress bar and the hover/focus ring.

| Element | Dark | Light |
|---|---|---|
| Page | `#0a0a0a` / text `#ededed` | `#ffffff` / text `#171717` |
| Bot bubble | `#171717`, border `#262626` | `#fafafa`, border `#e5e5e5` |
| Learner bubble | `#ededed`, text `#0a0a0a` | `#171717`, text `#ffffff` |
| Chip | border `#333`, text `#d4d4d4` | border `#d4d4d4`, text `#262626` |
| Progress track / fill | `#262626` / emerald-500 | `#e5e5e5` / emerald-500 |

Messages fade up in a short stagger; chips lift 2 px on hover with the emerald ring and
press in on click.

### G3. Start choice (the interview's last step)

A bot recap ("Goal … · Experience … · Time …") and an estimate: the course's total
minutes, summed from lesson metadata (currently 79, shown as "about 80 minutes"), and a
plain sentence about how long that is at their weekly time. Then three option cards:

| Option | What happens |
|---|---|
| **Start from the very first lesson** | Go to `/learn/00-welcome`. |
| **Skip what I already know** | Go to `/learn?mode=skip`: the course map in select mode (below). |
| **Let me look around first** | Go to `/learn`. |

**Suggested** (white border plus a "Suggested" tag): experience None yet or A little →
first lesson; I can write programs or I've built a website or app → skip. There is no
suggestion for skippers; they land on `/learn` with Welcome highlighted. Every option is
one tap; the suggestion only marks one.

**Skip mode on the course map:** each lesson row gets a checkbox; a sticky bar shows
"n selected · Done". Done saves the skips and returns to the normal map, which then
points at the first lesson that is neither completed nor skipped. Rules:

- Skipped lessons earn **no XP** and do not count toward streaks.
- Skipping is reversible: in the normal map a skipped lesson shows a "Skipped" state
  and can be opened at any time. Completing it later awards XP as usual and replaces
  "Skipped" with "Done".
- Lessons already completed cannot be marked skipped (their checkbox is disabled and
  ticked as done).
- Skip mode can be reopened later from the course map ("Skip lessons I know").

### G4. Profile (`/profile`, minimal)

Shows display name, email, XP and the saved interview answers, with "Redo the
interview" (goes to `/welcome?redo=1`, which runs it again and overwrites the answers).
It also holds **Change password** (G8). No account deletion in this project.
The sidebar's account menu links to it (G7).

### G5. Storage and API

New data, owned by the API:

- `user_onboarding` table: `user_id` (PK, FK users, cascade), `goal` (text enum,
  nullable), `goal_other` (text, ≤200, nullable), `experience` (enum, nullable),
  `weekly_time` (enum, nullable), `start_choice` (enum, nullable), `offered_at` (not
  null), `completed_at` (nullable), `skipped_at` (nullable), `updated_at`. One row per
  user; `onboarded` means a row exists. Answers are nullable because a skip can happen
  before any answer; a completed interview has all three answers (the API checks this).
- `lesson_skips` table: `user_id`, `lesson_slug`, `skipped_at`, PK
  (`user_id`, `lesson_slug`), cascade on user delete.
- Endpoints (all need a session; inputs validated with Zod schemas in
  `packages/shared`):
  - `GET /api/v1/onboarding` → `{ onboarding: {...} | null }`
  - `POST /api/v1/onboarding/offered` → creates the row with `offered_at` if missing
    (idempotent). Called by `/welcome` on load.
  - `PUT /api/v1/onboarding` → body `{ status: "completed" | "skipped", goal?,
    goalOther?, experience?, weeklyTime?, startChoice? }`; upsert. `completed`
    requires goal, experience and weekly time; `skipped` saves whatever was given.
    A redo overwrites the answers.
  - `PUT /api/v1/progress/skips` → body `{ slugs: string[] }`, replaces the user's skip
    set. Unknown slugs → 400; completed slugs are ignored.
  - `GET /api/v1/progress` gains `skipped: string[]` next to `completed`.
- Completing a lesson deletes its skip row in the same transaction.
- A Drizzle migration adds both tables (`apps/api/drizzle/0001_*.sql`).

Deciding whether to send someone to `/welcome` after sign-in: the login and register
responses (or `/me`) include `onboarded: boolean` (true if a row exists), so the web app
does not need a second request.

### G6. Look and motion system (approach A: built-in)

- **Motion with CSS plus React's built-in `<ViewTransition>`** (supported by Next 16
  with no config) for page changes and interview steps. No animation library.
  Browsers without view transitions simply switch pages without animating.
- **One button family**, shared by every page: solid primary (`#ededed` on dark,
  `#171717` on light), outline secondary, quiet text link. Hover lifts 1–2 px; keyboard
  focus shows the emerald ring; press scales to about 0.97. Disabled and loading states
  included (loading keeps the button's width).
- **Cards and list rows** use the same lift-and-ring hover. Lists fade up in a short
  stagger on page load.
- All motion ≤ 0.4 s. Under `prefers-reduced-motion: reduce`, transforms and staggers
  are turned off (opacity-only or none) and view transitions are skipped.
- **Font:** one clean Latin sans via `next/font` (self-hosted, no layout shift). No
  Bengali font is added in this project.
- **Restyle** to the new system: the sidebar (G7, replacing the navbar), `/learn` (signed-out banner,
  signed-in states: done, skipped, next-up, not started), lesson pages (header, reading
  width, complete control, "next lesson" link), `/login`, `/register`, plus the new
  `/welcome` and `/profile`. Light and dark both.
- Design tokens (colours, radii, shadows, durations, easings) live as CSS variables in
  `globals.css` and are used through Tailwind v4, so the Lab can reuse them.
- **Small, quiet markings** (owner feedback: the first mockups' markings were too
  big): lesson number circles about 22 px with ~10.5 px numbers; a finished lesson
  shows a thin check mark; status tags (Done, Skipped, Next up, Free preview,
  Suggested) are about 10 px text with 1 px × 7 px padding; no emoji anywhere (icons
  are thin single-colour line icons).

### G7. Left sidebar (replaces the top navbar)

Approved draft: `sidebar-draft` mockup. One sidebar on every page, in the root layout.

- **Top:** logo mark + "BackStack", and a collapse button that shrinks the sidebar to
  an icon rail (about 60 px; labels hidden; the choice is remembered in a cookie so the
  server renders it without a flash).
- **Pages:** Home, Learn, Lab (with a "Soon" tag and no link until the Lab exists).
  The current page is highlighted with a thin emerald bar on its left edge.
- **Signed in, "Your progress":** "Foundations · n of 11" with a thin emerald bar,
  XP and streak, and a "Continue: <next lesson>" link (first lesson neither completed
  nor skipped; hidden when all are done).
- **Signed out:** in place of progress, a line about the free account, a "Sign up
  free" primary button and a "Sign in" item.
- **Bottom:** a Light / Dark / Auto theme switch (replaces the current ThemeToggle),
  then the user's avatar initial, name and email. Clicking it opens a small menu:
  Profile, Redo the interview, Language (EN / বাং, the existing toggle moved here),
  Sign out. The menu closes on outside click and Escape and is keyboard-navigable.
- **Phone (< 768 px):** the sidebar is hidden; a slim top bar shows ☰ + logo. ☰ slides
  the sidebar in over the page with a dark scrim; tapping the scrim, Escape, or
  following a link closes it. Focus is trapped while it's open.
- Uses only the shared tokens and motion rules (≤ 0.4 s, reduce-motion respected).

### G8. Password: forgot, reset and change

Added at the owner's request.

- **Forgot password** (`/forgot-password`, linked from `/login` as "Forgot your
  password?"): an email field. The reply is always the same, "If an account exists for
  that email, we've sent a reset link", whether or not it exists.
- **Reset** (`/reset-password?token=…`, from the email): new password twice. The token
  is 32 random bytes, stored only as a SHA-256 hash, expires after 30 minutes and works
  once. A successful reset signs the user out everywhere (deletes their sessions),
  then sends them to `/login` with a "Password changed, sign in" note. An expired or
  used link shows "This link has expired" with a button to request a new one.
- **Change password** (in `/profile`): current password + new password. Wrong current
  password → "That's not your current password". On success, every other session is
  signed out; the current one stays.
- New passwords follow the existing sign-up rules (the same shared Zod schema).
- **API** (all inputs validated with shared Zod schemas):
  - `POST /api/v1/auth/password/forgot {email}` → always 202. Rate-limited per
    visitor (5 per hour) and at most 3 emails per address per hour.
  - `POST /api/v1/auth/password/reset {token, password}` → 204, or 400
    `{error: "Invalid or expired link"}`.
  - `POST /api/v1/auth/password/change {currentPassword, newPassword}` (session
    required) → 204, or 400 `{error: "Wrong current password"}`. Rate-limited like
    login.
  - New table `password_resets(id, user_id fk cascade, token_hash unique, expires_at,
    used_at null, created_at)`; expired rows are removed by the existing 6-hourly
    cleanup.
- **Email sending:** a small `Mailer` interface in the API with two implementations:
  a console mailer (development and tests: logs the link) and a real email provider
  in production. The reset email is plain text plus a simple HTML version: the link,
  the 30-minute expiry, "ignore this if it wasn't you".
- **Email provider: later (owner's decision).** The owner will buy a domain once the
  site is finished, then set up an email service (Resend was recommended). Until
  then, production has no mailer and `/forgot-password` says "Password reset is
  temporarily unavailable"; change password works. The build includes the `Mailer`
  interface and the console mailer, and the API picks the real provider only when
  its settings (`EMAIL_API_KEY`, `EMAIL_FROM`) are present, so switching it on later is
  configuration plus one small provider class, not a redesign.

## Non-goals

- **The landing page** (`apps/web/src/app/page.tsx`): the owner is designing it.
  This project does not edit that file at all. It picks up the new font and sidebar
  through the shared layout automatically; swapping its button for the new one is
  left to the owner's redesign.
- **Bengali for the new screens.** New strings are English only. The existing language
  toggle and existing translations stay as they are and keep working; a learner using
  Bengali sees English on `/welcome`, `/profile`, the skip mode and the new banners.
- An AI-driven interview.
- The Lab, challenges, the judge (Plan 2).
- Email verification, account deletion.
- Analytics on interview answers (they are stored; nothing reads them yet besides the
  suggestion and the profile page).

## Anti-goals (failure even if it "works")

- Slow or janky on a cheap Android phone (no heavy JS for motion, no large fonts).
- Motion that ignores the reduce-motion setting.
- A sign-in gate that loses the learner's place: after sign-up or sign-in they must land on the
  lesson they clicked (through the interview, if it runs).
- An interview that blocks learning: it must be skippable at every step and never shown
  automatically twice.
- Locked lesson content leaking to signed-out visitors (in HTML, RSC payload or JS).
- Colour creeping back in: the palette is neutral greys plus one emerald accent.

## Constraints

- Next.js 16.5 (App Router, Turbopack, `proxy.ts`), React 19.3, Tailwind v4. Read
  `node_modules/next/dist/docs` before writing Next code (per `AGENTS.md`).
- API: Express 5, Drizzle, Postgres (Neon in production). Tests refuse a non-local
  `DATABASE_URL`.
- Browser calls stay on the web origin (`/api/*` proxied to Render); no new origins.
- Keep the existing security headers and CSP `frame-ancestors 'none'`.
- No new runtime dependency is needed; adding one needs a reason in the plan.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | CSS transitions plus React `<ViewTransition>` | No extra JS; page and step transitions in modern browsers; plain switch elsewhere. |
| B | Motion (Framer Motion) | Springier, fine-grained control, but about 30–40 KB extra JS on every page; worse on cheap phones. |
| C | CSS only | Smallest, but no smooth page or step changes; less "premium". |

The owner chose A. B can be added later for a specific spot if ever needed.

## Decided by the owner

- Visitors can browse; lessons need a free account (Welcome free).
- Interview: scripted chat (style A), after sign-up, then "how do you want to start".
- Look: monochrome, matched to the current site (neutral greys plus the one emerald).
- No lock marking on lessons; clicking one goes straight to sign-in.
- Smaller markings; a left sidebar with everything in it (draft approved "for now"; more updates may come).
- Approved mockups: interview look, start choice, signed-out course map.
- No Bengali for now; motion approach A.
- The landing page is the owner's to design.
- Error and warning messages may use red (and the lesson fallback notice amber); everything else stays neutral greys plus emerald.

## My calls (owner can override)

- `00-welcome` is the only free lesson.
- The interview runs once for existing users too, the next time they open `/learn` or
  a lesson (or sign in), and opening it once counts, even if they leave midway.
- Skipping the interview saves the answers given so far.
- When the API can't be reached but a session cookie exists, locked lessons show a
  "waking up" page instead of sending the learner to sign-up.
- `page.tsx` (landing) is not touched by this project.
- A learner who came via a locked lesson gets "Continue to <lesson>" as the suggested
  start option.
- Skips earn no XP, are reversible, and completing a skipped lesson awards XP.
- Storage as two new tables; API shapes as in G5.
- A minimal profile page as the place to redo the interview.

## Left to the builder

- Exact easings and durations (within ≤ 0.4 s), shadow values, radii.
- Copy wording (bot lines, reactions, banners), within the meaning given here.
- Profile page layout; the "change answer" vs "back" control in the interview.
- Which Latin font (a clean neutral sans, e.g. Inter or Geist).
- Component file structure.

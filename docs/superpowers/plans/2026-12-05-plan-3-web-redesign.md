# BackStack Plan 3: Web Redesign and Onboarding

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gate lessons behind a free account, add the scripted welcome interview with a start choice and skip mode, a profile page, forgot/reset/change password, and restyle the site with one token-based look, a left sidebar and a built-in motion system.

**Architecture:** The API gains three tables (`user_onboarding`, `lesson_skips`, `password_resets`) and their routes, with inputs validated by new Zod schemas in `packages/shared`. The web app gets a three-way session state, one access module that owns every gate and redirect, design tokens in `globals.css`, a sidebar in the root layout replacing the navbar, and the new pages `/welcome`, `/profile`, `/forgot-password`, `/reset-password`. Motion is CSS plus React `<ViewTransition>`; no animation library.

**Tech Stack:** Next.js 16.5 (App Router, Turbopack, `proxy.ts`), React 19.3, Tailwind v4, `next/font`, Express 5, Drizzle, Postgres, argon2, express-rate-limit, Zod, Vitest, Supertest.

**Spec:** `docs/superpowers/specs/2026-12-05-web-redesign-onboarding-design.md` (G1–G8)

## Global Constraints
- Do not edit `apps/web/src/app/page.tsx` (landing page; the owner designs it).
- New strings are English only: add keys to `apps/web/src/messages/en.json` only; `t()` already falls back to `en` for `bn`.
- Palette: neutral greys plus one emerald accent (emerald-500 `#10b981`). No other hues, no emoji anywhere in new UI.
- All motion ≤ 0.4 s; under `prefers-reduced-motion: reduce` transforms and staggers are off and view transitions are skipped.
- No new runtime dependency (`next/font` is part of `next`). Read `node_modules/next/dist/docs/` before writing Next code (per `AGENTS.md`).
- Browser calls stay on the web origin (`/api/*` via `proxy.ts`). Keep the existing security headers and CSP `frame-ancestors 'none'`.
- Locked lesson content (MDX source or rendered HTML) is never sent to a visitor who is not signed in, including in the RSC payload.
- API tests refuse a non-local `DATABASE_URL`; local verification uses only the Docker Postgres. Never run migrations against Neon in this plan.
- `FREE_LESSONS = ["00-welcome"]`; status tags are ~10 px text with 1 px × 7 px padding; lesson number circles ~22 px.

## Review Focus
1. A `next` value that is absolute (`https://evil.com`), protocol-relative (`//evil.com`) or not a path is replaced by `/learn` everywhere it is followed: login, register, `/welcome`, skip. (Task 6 tests `safeNext` with these; Task 11 routes all exits through it.)
2. A reset token that is reused, expired, or submitted twice at the same moment works at most once; argon2 runs only after the token is found valid. (Task 5 tests reuse, expiry and two parallel resets.)
3. A signed-in user whose API is asleep opens a locked lesson: they see "Waking up the server…", never the lesson and never `/register`. (Task 6 tests the gate's three outcomes.)
4. A user who opens `/welcome` and closes the tab is never auto-redirected there again, and `/welcome?redo=1` still works. (Task 3 tests that `offered` alone makes `onboarded` true; Task 6 tests the redirect helper.)
5. Skipping then completing a lesson awards XP once and removes the skip; marking a completed lesson skipped is ignored. (Task 4.)

---

## File Structure
- `packages/shared/src/account.ts`: onboarding, skips and password Zod schemas and enums.
- `apps/api/src/db/schema.ts` (+ `drizzle/0001_*.sql`): the three new tables.
- `apps/api/src/onboarding/{routes.ts,service.ts,onboarding.test.ts}`.
- `apps/api/src/progress/{routes.ts,service.ts}`: skips.
- `apps/api/src/auth/{password.ts,mailer.ts,password.test.ts}`: forgot/reset/change and the Mailer.
- `apps/web/src/lib/{session.ts,access.ts,course.ts,interview.ts}`: session state, gates, course helpers, interview logic.
- `apps/web/src/components/ui/{Button.tsx,Tag.tsx}`: the shared button family and status tag.
- `apps/web/src/components/sidebar/{Sidebar.tsx,AccountMenu.tsx,MobileNav.tsx,ThemeSwitch.tsx}`.
- `apps/web/src/app/{welcome,profile,forgot-password,reset-password}/page.tsx` plus their client components.

### Task 1: Shared account schemas
**Files:** Create `packages/shared/src/account.ts`, `packages/shared/src/account.test.ts`; modify `packages/shared/src/index.ts`.
**Interfaces:** Produces:
- `GOALS = ["job","school","own-app","curious","other"]`, `EXPERIENCE = ["none","little","programs","built-app"]`, `WEEKLY_TIME = ["1h","2-4h","5h+"]`, `START_CHOICES = ["first","skip","look","continue"]` (as const) and their union types `Goal`, `Experience`, `WeeklyTime`, `StartChoice`.
- `passwordSchema = z.string().min(10).max(128)` (move the rule out of `apps/api/src/auth/routes.ts`, which then imports it).
- `onboardingPutSchema`: `{ status: "completed"|"skipped", goal?, goalOther?: string.trim().max(200), experience?, weeklyTime?, startChoice? }`, refined so `completed` requires goal, experience and weeklyTime, and `goalOther` is allowed only when `goal === "other"`.
- `skipsPutSchema = { slugs: string[] }` (max 100 items, each matching the slug regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, deduplicated by the consumer).
- `forgotSchema = { email }` (trimmed, email, max 254), `resetSchema = { token: string 43 chars base64url, password: passwordSchema }`, `changePasswordSchema = { currentPassword: string 1..128, newPassword: passwordSchema }`.
- [ ] **Step 1:** Write tests: `completed` without `weeklyTime` fails; `skipped` with no answers passes; `goalOther` of 201 chars fails; `goalOther` with `goal: "job"` fails; `slugs: ["../x"]` fails; `resetSchema` rejects a 42-char token; `passwordSchema` rejects 9 and 129 chars.
- [ ] **Step 2:** Run `npm test -w @backstack/shared`; expect FAIL (module missing).
- [ ] **Step 3:** Implement `account.ts`, export it from `index.ts`, and switch the API's register body to `passwordSchema`.
- [ ] **Step 4:** Run `npm test`; expect all PASS (existing auth tests still green). Commit `feat(shared): account, onboarding and password schemas`.

### Task 2: Database tables and migration
**Files:** Modify `apps/api/src/db/schema.ts`, `apps/api/src/db/schema.test.ts`; generate `apps/api/drizzle/0001_*.sql` and its meta.
**Interfaces:** Produces Drizzle tables:
- `userOnboarding`: `userId` uuid PK FK users cascade; `goal`, `goalOther`, `experience`, `weeklyTime`, `startChoice` text nullable; `offeredAt` timestamptz not null; `completedAt`, `skippedAt` nullable; `updatedAt` not null default now. Check constraint `goal_other` length ≤ 200.
- `lessonSkips`: `userId` FK cascade, `lessonSlug` text, `skippedAt` not null default now, PK (`userId`,`lessonSlug`).
- `passwordResets`: `id` uuid PK default random, `userId` FK cascade, `tokenHash` text unique, `expiresAt` not null, `usedAt` nullable, `createdAt` not null default now; index on (`userId`,`createdAt`).
- [ ] **Step 1:** Extend `schema.test.ts`: the three tables exist after migration; deleting a user removes their rows in all three; a duplicate `(user, slug)` skip insert fails; a duplicate `token_hash` fails.
- [ ] **Step 2:** Run the API tests; expect FAIL.
- [ ] **Step 3:** Add the tables; run `npx drizzle-kit generate --name onboarding_skips_resets` in `apps/api`; read the generated SQL (it must only create, never drop); apply with `npm run db:migrate -w @backstack/api` against the local Docker database.
- [ ] **Step 4:** Run `npm test`; expect PASS. Commit `feat(api): onboarding, lesson skip and password reset tables`.

### Task 3: Onboarding API and `onboarded` flag
**Files:** Create `apps/api/src/onboarding/{service.ts,routes.ts,onboarding.test.ts}`; modify `apps/api/src/app.ts`, `apps/api/src/auth/service.ts`, `apps/api/src/auth/routes.ts`.
**Interfaces:**
- Consumes `onboardingPutSchema` (Task 1), `userOnboarding` (Task 2), `requireUser`.
- Produces `PublicUser` gains `onboarded: boolean` (true when a `user_onboarding` row exists), returned by register, login and `/me`; `userForToken` computes it with a left join, not a second query.
- `type Onboarding = { goal, goalOther, experience, weeklyTime, startChoice, offeredAt, completedAt, skippedAt }` (ISO strings / null).
- Routes under `/api/v1/onboarding`: `GET /` → `{ onboarding: Onboarding | null }`; `POST /offered` → 204, inserts with `onConflictDoNothing`; `PUT /` → 200 `{ onboarding }`, upsert that overwrites all five answers (unset ones become null), sets `completedAt` or `skippedAt` to now and clears the other, keeps `offeredAt` (sets it if the row is new). Invalid body → 400 `{error:"Invalid input", issues}`. No session → 401.
- [ ] **Step 1:** Write tests: register returns `onboarded:false`; after `POST /offered` (twice, both 204) `/me` returns `onboarded:true` and `GET` shows only `offeredAt`; `PUT completed` without `experience` → 400; a valid `PUT completed` then a redo `PUT skipped {goal:"curious"}` leaves `experience` null, `skippedAt` set and `completedAt` null; another user cannot see the first user's row; no cookie → 401 on all three.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement the service, routes and the `onboarded` join; mount the router in `createApp`.
- [ ] **Step 4:** Run `npm test`; expect PASS. Commit `feat(api): onboarding endpoints and onboarded flag`.

### Task 4: Lesson skips
**Files:** Modify `apps/api/src/progress/{service.ts,routes.ts,progress.test.ts}`.
**Interfaces:**
- Consumes `skipsPutSchema`, `lessonSkips`, the router's existing `lessonSlugs` set.
- Produces `setSkips(db, userId, slugs: string[]): Promise<string[]>` (in one transaction: delete the user's skips, insert the deduplicated slugs that are not completed; returns the stored set); `getProgress` returns `{ completed, skipped, streak }`; `completeLesson` deletes the lesson's skip row inside its existing transaction.
- Route `PUT /api/v1/progress/skips` → 200 `{ skipped: string[] }`; any slug not in `lessonSlugs` → 400 `{error:"Unknown lesson"}` and nothing changes.
- [ ] **Step 1:** Write tests: `PUT {slugs:["a","b"]}` then `GET` shows `skipped:["a","b"]` and XP unchanged and streak 0; a second `PUT {slugs:["b"]}` replaces the set; a completed slug in the body is not stored; an unknown slug → 400 and the previous set is intact; completing a skipped lesson awards 10 XP once and removes it from `skipped`; `{slugs:[]}` clears all.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`; expect PASS. Commit `feat(api): lesson skips`.

### Task 5: Password forgot, reset and change
**Files:** Create `apps/api/src/auth/{mailer.ts,password.ts,password.test.ts}`; modify `apps/api/src/app.ts`, `apps/api/src/config/env.ts`, `apps/api/src/index.ts`, `apps/api/src/auth/service.ts`.
**Interfaces:**
- `resetEmail(link): { subject, text, html }`: the link, "This link expires in 30 minutes", and "If you didn't ask for this, ignore this email"; the HTML escapes the link. `interface Mailer { sendPasswordReset(to: string, link: string): Promise<void> }` (implementations build the message with `resetEmail`); `ConsoleMailer` logs `[mail] password reset for <to>: <link>`; `pickMailer(env): Mailer | null` returns `null` when `NODE_ENV === "production"` (until a provider class is added for `EMAIL_API_KEY` + `EMAIL_FROM`, both optional in `env.ts`), else `ConsoleMailer`.
- `AppDeps` gains `mailer?: Mailer | null` and `forgotLimit?: number` (default 5). The reset link is `${webOrigin}/reset-password?token=<token>`.
- `passwordRouter(db, opts)` mounted at `/api/v1/auth/password`:
  - `GET /status` → `{ resetAvailable: boolean }` (mailer present). My call: the web page needs this to show "temporarily unavailable" before the visitor types.
  - `POST /forgot` → 503 `{error:"Password reset is temporarily unavailable"}` when no mailer; else always 202 `{}`. Per-visitor limiter 5/hour using `rateLimitKey`. Sends only when the email belongs to a user and that user has fewer than 3 `password_resets` rows created in the last hour. Token: `randomBytes(32).toString("base64url")`, stored as `hashToken(token)`, `expiresAt = now + 30 min`. The mail is sent after the response is decided, and its failure is logged, never surfaced.
  - `POST /reset` → in one statement `UPDATE password_resets SET used_at = now WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now RETURNING user_id`; no row → 400 `{error:"Invalid or expired link"}` (argon2 not called); else hash the new password, update the user, delete all their sessions and mark their other unused resets used, then 204.
  - `POST /change` (requireUser, limiter like login) → wrong current password → 400 `{error:"Wrong current password"}`; else update hash, delete the user's sessions except the one whose `tokenHash` matches the request cookie, 204.
- `deleteExpiredSessions` (or a sibling called from the same 6-hourly job in `index.ts`) also deletes `password_resets` with `expires_at < now`.
- [ ] **Step 1:** Write tests with a capturing mailer: `resetEmail` text contains the link and "30 minutes"; forgot for an unknown email → 202 and no mail; for a known email → 202 and one link; the 4th forgot for the same address within an hour → 202 and no 4th mail; the 6th request from one visitor → 429; reset with the mailed token → 204, old sessions now 401, login with the new password works; the same token again → 400; an expired token (insert with past `expiresAt`) → 400; two parallel resets with one token → exactly one 204; reset with a 9-char password → 400; change with a wrong current password → 400; change success keeps the current cookie valid and makes a second session 401; `createApp` with `mailer: null` → `GET /status` false and forgot 503; cleanup removes an expired reset row.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement; wire `pickMailer(env)` in `index.ts`.
- [ ] **Step 4:** Run `npm test` and `npm run typecheck`; expect PASS. Commit `feat(api): forgot, reset and change password with a Mailer interface`.

### Task 6: Web session state and access gates
**Files:** Modify `apps/web/src/lib/session.ts`, `apps/web/src/lib/api.ts`, `apps/web/src/app/learn/[slug]/page.tsx`; create `apps/web/src/lib/access.ts`, `apps/web/src/lib/access.test.ts`, `apps/web/src/lib/course.ts`, `apps/web/src/lib/course.test.ts`, `apps/web/src/components/WakingUp.tsx`.
**Interfaces:**
- `ApiUser` gains `onboarded: boolean`. `type Session = { status: "signedIn"; user: ApiUser } | { status: "signedOut" } | { status: "unknown" }`.
- `getSession(): Promise<Session>` wrapped in React `cache()`: no cookie or API 401 → signedOut; 200 → signedIn; timeout, network error or 5xx → unknown. `getProgress()` (also `cache()`d) returns `{ completed, skipped, streak } | null`. `getUser` is removed; update its callers.
- `access.ts`: `FREE_LESSONS = ["00-welcome"]`; `isFree(slug)`; `lessonGate(session, slug): "allow" | "login" | "waking"` (free → allow; signedIn → allow; unknown → waking; signedOut → login); `loginHref(next)` → `/login?next=<encoded>`; `welcomeRedirect(session, next): string | null` (signedIn and not onboarded → `/welcome?next=<encoded safeNext(next)>`, else null).
- `safeNext` (in `api.ts`) also rejects `//…`, `/\…` and anything not starting with a single `/`.
- `course.ts`: `courseMinutes(lessons)`, `roundedMinutes(n)` (nearest 10: 79 → 80), `nextUp(lessons, completed, skipped): LessonMeta | null` (first in order neither completed nor skipped), `nextInOrder(lessons, slug): LessonMeta | null`.
- `WakingUp` (client): "Waking up the server…" with a spinner, calls `router.refresh()` every 5 s up to 6 times, and a Retry button.
- Lesson page order: read `params` and session first; `login` → `redirect(loginHref(...))`; `waking` → render `WakingUp` only; then `welcomeRedirect` → `redirect`; only then `loadLesson`.
- [ ] **Step 1:** Write tests: `lessonGate` for the four cases; `welcomeRedirect` null for onboarded, signedOut and unknown; `safeNext` for `https://evil.com`, `//evil.com`, `/\evil.com`, `learn`, `/learn/02-x?y=1`; `roundedMinutes(79) === 80`; `nextUp` skips completed and skipped and returns null when all done; `getSession` with mocked `fetch` and `next/headers` returns the three states (401, 200, rejected fetch, 503).
- [ ] **Step 2:** Run `npm test -w @backstack/web`; expect FAIL.
- [ ] **Step 3:** Implement and update `layout.tsx`, `learn/page.tsx` and the lesson page to the new API.
- [ ] **Step 4:** Run tests and `npm run typecheck -w @backstack/web`; expect PASS. Run the dev servers, sign out, open `/learn/01-<any>`: expect a redirect to `/login?next=…`; run `curl -s localhost:3000/learn/<locked-slug>` without a cookie and confirm the body contains none of the lesson's text. Commit `feat(web): three-way session and lesson access gate`.

### Task 7: Design tokens, font, buttons and motion
**Files:** Modify `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`; create `apps/web/src/components/ui/{Button.tsx,Tag.tsx,ui.test.tsx}`.
**Interfaces:**
- CSS variables on `:root` / dark: `--bg --fg --muted --subtle --border --surface --surface-2 --accent (#10b981) --radius-sm/md/lg --shadow-sm/md --dur-fast (120ms) --dur (200ms) --dur-slow (360ms) --ease-out`; registered with Tailwind v4 `@theme inline` so classes like `bg-surface`, `border-border`, `text-muted` work. Dark values match the spec's table (`#0a0a0a`, `#171717`, `#262626`, `#ededed` …), light likewise.
- Utility classes: `.lift` (hover `translateY(-2px)` + `--shadow-md`), `.ring-focus` (`:focus-visible` 2 px emerald ring), `.press` (`:active` scale .97), `.fade-up` with `--i` stagger (40 ms × index, capped at 8). A `@media (prefers-reduced-motion: reduce)` block disables transforms, staggers and `::view-transition-*` animations.
- Font: `Geist` from `next/font/google` (latin subset, `display: "swap"`), applied on `<html>` via its CSS variable.
- `Button({ variant: "primary"|"secondary"|"quiet", size?: "sm"|"md", loading?: boolean, href?: string, ...buttonProps })`: renders `<Link>` when `href` is set; `loading` shows a spinner, sets `aria-busy` and `disabled`, and keeps the width (label stays in the DOM with `invisible`). Primary is `#ededed` on dark and `#171717` on light.
- `Tag({ tone: "done"|"skipped"|"next"|"free"|"suggested", children })`: ~10 px text, 1 px × 7 px padding; `free` uses an emerald outline, others neutral.
- [ ] **Step 1:** Write `ui.test.tsx` with `renderToStaticMarkup`: `Button href="/x"` renders an `<a>`; `loading` renders `aria-busy="true"` and `disabled`; `Tag tone="free"` contains its text and the emerald outline class.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement tokens, font and components. Read `node_modules/next/dist/docs/app/guides/view-transitions.md` and wrap the layout's page content in `<ViewTransition>` with a short crossfade (≤ 0.4 s) defined in CSS.
- [ ] **Step 4:** Run tests and typecheck; expect PASS. Commit `feat(web): design tokens, font, button family and motion rules`.

### Task 8: Left sidebar
**Files:** Create `apps/web/src/components/sidebar/{Sidebar.tsx,AccountMenu.tsx,MobileNav.tsx,ThemeSwitch.tsx,sidebar.test.tsx}`; modify `apps/web/src/app/layout.tsx`, `apps/web/src/messages/en.json`; delete `Navbar.tsx` and `ThemeToggle.tsx` (keep `LanguageToggle` logic, moved into the menu).
**Interfaces:**
- Consumes `getSession`, `getProgress`, `listLessons`, `nextUp` (Task 6), `Button`, tokens (Task 7), `savePrefs`, `SignOutButton`.
- `Sidebar({ lang, theme, session, progress, lessons, collapsed })` (server component, rendered by the layout): logo mark + "BackStack"; collapse button (client) writes cookie `bs_sidebar=collapsed|open` (1 year, path `/`, SameSite Lax) and toggles a `data-collapsed` attribute; layout reads the cookie so the server renders the right width (rail ≈ 60 px, labels `sr-only`). Nav: Home `/`, Learn `/learn`, Lab (Tag "Soon", no link, `aria-disabled`); active item has a 2 px emerald left bar (client `usePathname`). Signed in: "Foundations · n of 11" with a thin emerald bar, XP, streak, "Continue: <title>" (hidden when `nextUp` is null). Signed out: one line about the free account, `Button` "Sign up free" → `/register`, quiet "Sign in" → `/login`. Unknown: neither block. Bottom: `ThemeSwitch` (Light / Dark / Auto, a three-segment control saving via `savePrefs`); signed-in avatar initial, name and email opening `AccountMenu`.
- `AccountMenu` (client): button with `aria-haspopup="menu"`/`aria-expanded`; items Profile `/profile`, Redo the interview `/welcome?redo=1`, Language EN / বাং, Sign out; Arrow keys move focus, Escape and outside click close and return focus to the button.
- `MobileNav` (client, below 768 px): top bar with ☰ + logo; opens the same sidebar as a drawer over a scrim; scrim click, Escape and route change close it; focus is trapped inside while open and restored to ☰ after.
- `theme.system` in `en.json` becomes "Auto".
- [ ] **Step 1:** Write `sidebar.test.tsx` (`renderToStaticMarkup`, mocking `next/navigation`): signed out shows "Sign up free" and no "Foundations"; signed in with 3 completed shows "Foundations · 3 of 11" and "Continue:"; all done hides "Continue:"; unknown shows neither; `collapsed` renders `data-collapsed="true"`; Lab has no `href`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement and replace `<Navbar>` in `layout.tsx` with a two-column shell (sidebar + `<main>`).
- [ ] **Step 4:** Run tests and typecheck; expect PASS. In the browser at 1280 px and 375 px check: collapse survives reload without a flash; the account menu works with keyboard only; the drawer traps Tab and closes on Escape. Commit `feat(web): left sidebar replaces the navbar`.

### Task 9: Course map and skip mode
**Files:** Modify `apps/web/src/app/learn/page.tsx`; create `apps/web/src/components/course/{LessonRow.tsx,SkipMode.tsx,course.test.tsx}`.
**Interfaces:**
- Consumes `getSession`, `getProgress`, `welcomeRedirect`, `nextUp`, `isFree`, `loginHref`, `Tag`, `Button`.
- `/learn` (accepts `searchParams.mode`): run `welcomeRedirect(session, "/learn")` first. Signed out: banner "Create a free account to unlock every lesson, save your progress and earn XP" + `Button` "Sign up free" → `/register?next=/learn`; Welcome shows Tag `free`; locked rows link straight to `loginHref("/learn/<slug>")` with no lock marking. Signed in: rows show Tag `done` (thin check), `skipped` or `next` (on `nextUp`); a quiet "Skip lessons I know" link → `/learn?mode=skip`. Unknown: plain list, no banner, plus note "Couldn't load your progress". Signed-out visitors with `?mode=skip` see the normal map.
- `LessonRow({ lesson, index, state: "done"|"skipped"|"next"|"todo", href, free })`: 22 px number circle (~10.5 px numeral; check icon when done), title, summary, minutes; `.lift .ring-focus .fade-up`.
- `SkipMode({ lessons, completed, skipped })` (client): checkbox per row, pre-ticked for current skips; completed rows disabled and ticked as done; sticky bar "n selected · Done"; Done → `PUT /api/v1/progress/skips` with the ticked set, then `router.push("/learn")` and `router.refresh()`; error shows a one-line message and keeps the selection.
- [ ] **Step 1:** Write `course.test.tsx`: `LessonRow` done renders the done tag and no emoji; free renders the "Free preview" tag; `SkipMode` renders completed rows with `disabled` checkboxes and shows "2 selected" for two pre-skipped lessons.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement and restyle the page with tokens.
- [ ] **Step 4:** Run tests and typecheck; expect PASS. In the browser: signed out, click a locked lesson → login with `next`; signed in, skip two, Done → they show "Skipped" and "Next up" moves. Commit `feat(web): course map states and skip mode`.

### Task 10: Lesson page and auth pages
**Files:** Modify `apps/web/src/app/learn/[slug]/page.tsx`, `apps/web/src/components/{CompleteControl.tsx,CompleteButton.tsx,AuthForm.tsx}`, `apps/web/src/app/{login,register}/page.tsx`, `apps/web/src/app/globals.css` (`.lesson` rules to tokens), `apps/web/src/lib/access.ts`, `apps/web/src/components/lesson.test.tsx`; create `apps/web/src/app/forgot-password/{page.tsx,ForgotForm.tsx}`, `apps/web/src/app/reset-password/{page.tsx,ResetForm.tsx}`.
**Interfaces:**
- Lesson page: header (lesson n of 11, minutes), reading width ~68ch, `CompleteControl` using `Button` (the signed-out branch stays only for the free lesson: "Sign up free to save your progress" → `/register?next=/learn/00-welcome`), and a "Next lesson: <title>" link from `nextInOrder` (hidden on the last lesson). Remove the `✓` glyph in favour of a line icon.
- `afterAuthPath(user: {onboarded: boolean}, next?: string): string` in `access.ts`: onboarded → `safeNext(next)`, else `/welcome?next=<encoded safeNext(next)>`.
- `AuthForm`: after success, `router.push(afterAuthPath(data.user, next))`; the "New here?" / "Already have an account?" links carry `next`; login shows "Forgot your password?" → `/forgot-password`; when the URL has `reset=1`, login shows the note "Password changed, sign in"; uses `Button loading`.
- `/forgot-password`: server reads `GET /api/v1/auth/password/status`; unavailable (or API unreachable) → "Password reset is temporarily unavailable"; else an email form that always ends on "If an account exists for that email, we've sent a reset link".
- `/reset-password?token=`: missing token → the expired state; form "New password" + "Repeat password" (must match, 10–128); 204 → `router.push("/login?reset=1")`; 400 → "This link has expired" with `Button` "Request a new link" → `/forgot-password`.
- [ ] **Step 1:** Extend `lesson.test.tsx`: signed-out `CompleteControl` links to `/register?next=…`; write tests that `ResetForm` with mismatched passwords shows an error without calling `fetch`, and the new pure helper `afterAuthPath(user, next)` in `access.ts` returns `/welcome?next=%2Flearn%2F01-x` for `{onboarded:false}` with next `/learn/01-x`, and `/learn` for `{onboarded:true}` with next `//evil.com`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run tests and typecheck; expect PASS. In the browser: register from a locked lesson → `/welcome?next=…`; forgot → the console mailer's link → reset → login note. Commit `feat(web): restyled lesson and auth pages, forgot and reset password`.

### Task 11: Welcome interview and start choice
**Files:** Create `apps/web/src/lib/interview.ts`, `apps/web/src/lib/interview.test.ts`, `apps/web/src/app/welcome/{page.tsx,Interview.tsx}`; modify `en.json`.
**Interfaces:**
- Consumes the Task 1 enums, `onboardingPutSchema` shape, `safeNext`, `courseMinutes`, `roundedMinutes`, `getSession`.
- `interview.ts` (pure): `type Answers = { goal?: Goal; goalOther?: string; experience?: Experience; weeklyTime?: WeeklyTime }`; `stepOf(answers): 1|2|3|4`; `suggestedStart(experience?, nextLesson?: string): StartChoice | null` (`nextLesson` → "continue"; none/little → "first"; programs/built-app → "skip"; else null); `startOptions(nextLesson?: {slug,title})` → the three cards, with "first" replaced by `continue` ("Continue to <title>") when `nextLesson` is set; `destination(choice, next)` → `/learn/00-welcome` | `/learn?mode=skip` | `/learn` | `safeNext(next)`; `weeksText(minutes, weeklyTime)` (e.g. 80 min at "1h" → "about 2 weeks at an hour a week"; at "5h+" → "under a week"); `putBody(answers, status, startChoice?)`.
- `page.tsx` (server): signed out → `redirect(loginHref("/welcome"))`; unknown → `WakingUp`; signed in → `POST /api/v1/onboarding/offered` server-side with the cookie (ignore failure); work out `nextLesson` when `safeNext(next)` is `/learn/<slug>`; pass `displayName`, `next`, `redo`, total minutes and `nextLesson` to `Interview`. The first bot line greets the learner by display name.
- `Interview` (client): chat layout per the spec table (bot bubbles left, learner bubbles right, chips); header "n / 4", emerald progress bar and "Skip"; after an answer, the learner bubble, a ~600 ms typing indicator (0 ms under reduced motion), then the next bot line; "Change answer" on the last learner bubble steps back; "Something else…" opens a text field (max 200, counter). Step 4: recap line, "about 80 minutes" + `weeksText`, three option cards with the suggested one marked (white/black border + Tag `suggested`). Choosing → `PUT` completed with `startChoice`, then `router.push(destination(...))`. Skip → `PUT` skipped with answers so far, then `router.push(safeNext(next))`. If the `PUT` fails, still navigate (the row already has `offered_at`). Steps change inside `<ViewTransition>`.
- [ ] **Step 1:** Write `interview.test.ts`: `suggestedStart("little")==="first"`, `("built-app")==="skip"`, `(undefined)===null`, `("none","/learn/03-x")==="continue"`; `startOptions({slug:"03-x",title:"HTTP"})` has "Continue to HTTP" and no "first"; `destination("skip")==="/learn?mode=skip"`, `destination("continue","//evil.com")==="/learn"`; `putBody({goal:"job"}, "skipped")` omits the unanswered fields; `weeksText(80,"1h")` mentions 2 weeks.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement `interview.ts`, the page and the component.
- [ ] **Step 4:** Run tests and typecheck; expect PASS. In the browser: a new account lands on `/welcome`; closing the tab and opening `/learn` does not redirect again; finishing with "Skip what I already know" opens skip mode; `/welcome?redo=1` runs again and overwrites; with reduced motion emulated there is no typing delay. Commit `feat(web): welcome interview and start choice`.

### Task 12: Profile and change password
**Files:** Create `apps/web/src/app/profile/{page.tsx,ChangePasswordForm.tsx}`; modify `en.json`.
**Interfaces:**
- Consumes `getSession`, `GET /api/v1/onboarding` (server fetch with the cookie), `changePasswordSchema` rules, `Button`.
- Signed out → `redirect(loginHref("/profile"))`; unknown → `WakingUp`. Shows display name, email, XP, saved answers as readable labels ("Not answered" for nulls; "Skipped on <date>" when skipped), `Button` "Redo the interview" → `/welcome?redo=1`.
- `ChangePasswordForm` (client): current, new, repeat; client checks new = repeat and length 10–128; `POST /api/v1/auth/password/change`; 400 → "That's not your current password"; 204 → "Password changed. Other devices have been signed out." and the form clears.
- [ ] **Step 1:** Write a test for the pure label helper `answerLabel(field, value)` (in `interview.ts`): `("goal","own-app")` → "Build my own app", `("experience",null)` → "Not answered".
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run tests and typecheck; expect PASS. In the browser: change the password with a wrong current one, then a right one; the other browser session is signed out. Commit `feat(web): profile page with change password`.

### Task 13: Whole-site check and deploy notes
**Files:** Modify `README.md` (or `docs/deploy.md` if it exists) with the deploy steps below.
- [ ] **Step 1:** Run `npm test`, `npm run typecheck` and `npm run build -w @backstack/web` from the root; expect all PASS with no new warnings.
- [ ] **Step 2:** Browser pass in light and dark, at 1280 px and 375 px, with reduced motion on and off: `/learn`, a lesson, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/welcome`, `/profile`. Check: no emoji, no colour besides greys and emerald, tags and number circles at the specified sizes, focus ring visible on every control, no layout shift from the font.
- [ ] **Step 3:** Stop the API and open a locked lesson with a session cookie: "Waking up the server…" appears, then the lesson once the API is back.
- [ ] **Step 4:** Write deploy notes: run migration `0001` on Neon before deploying the API (owner runs it; the plan never touches Neon); `EMAIL_API_KEY` / `EMAIL_FROM` stay unset until the domain and provider exist, so production shows "temporarily unavailable" for reset; nothing new is needed on Vercel. Commit `docs: deploy notes for the redesign`.

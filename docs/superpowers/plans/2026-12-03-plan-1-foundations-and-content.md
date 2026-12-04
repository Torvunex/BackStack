# BackStack Plan 1: Foundations and Content Slice

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild BackStack from scratch up to a shippable, sandbox-free product: accounts, a bilingual foundation course (about 10 lessons, 3 videos), progress, XP and streaks.

**Architecture:** npm-workspaces monorepo. `apps/api` (Express + Drizzle + Postgres) owns accounts and progress. `apps/web` (Next.js) renders lessons from MDX files in `content/`, validated by a shared schema. The judge, Python track and payments are separate later plans (spec steps 3-5).

**Tech Stack:** TypeScript, Node 20+, Express 5, Drizzle ORM, Postgres 17, Redis 7 (compose only, unused until the judge plan), Next.js, Tailwind, MDX, Zod, Vitest, Supertest.

**Spec:** `docs/superpowers/specs/2026-12-03-backstack-design.md` (sections 5 and 7, steps 1-2)

## Global Constraints
- Everything is recreated from scratch; only the git repo and `docs/` survive Task 1.
- One developer, near-zero running cost: no paid services in this plan.
- UI languages `en` and `bn`; every lesson has `en`, and `bn` may fall back to `en`.
- Foundation course is language-neutral; no Node/Python-specific content here.
- Sessions use server-side hashed tokens in HttpOnly cookies; never store raw tokens.
- Free tier: the whole foundation course is free (no paywall code in this plan).

## Review Focus
1. Registering the same email in different letter case is rejected as a duplicate.
2. Expired or logged-out session tokens return 401, not stale data.
3. Completing the same lesson twice awards XP once.
4. A streak does not break or double-count across midnight in the learner's own timezone.
5. A lesson missing its `bn` file renders the `en` version; an unknown slug returns 404.

---

## File Structure
- `packages/shared/src/lesson.ts`: Zod `lessonMetaSchema` and `LessonMeta` type.
- `apps/api/src/{app.ts,index.ts,config/env.ts}`: app factory, bootstrap, validated env.
- `apps/api/src/db/{schema.ts,index.ts}`: tables `users`, `sessions`, `lesson_progress`, `daily_activity`.
- `apps/api/src/auth/{routes.ts,service.ts,middleware.ts}`: register/login/logout/me.
- `apps/api/src/progress/{routes.ts,service.ts,streak.ts}`: complete lesson, XP, streaks.
- `apps/web/src/lib/content.ts`: lesson loader. `apps/web/src/app/...`: pages.
- `content/foundation/<slug>/{en,bn}.mdx`: lesson files.

### Task 1: Reset and workspace skeleton
**Files:** Delete `apps/`, `packages/`, root `package-lock.json`; Create root `package.json`, `tsconfig.base.json`, `.gitignore`, `vitest.workspace.ts`.
**Interfaces:** Produces: workspaces `apps/*`, `packages/*`; root script `test` runs Vitest across workspaces.
- [ ] **Step 1:** Remove the old scaffold (`git rm -r apps packages package-lock.json`), keep `docs/`, `docker-compose.yml`, `README.md`.
- [ ] **Step 2:** Create the root workspace config with scripts `dev:api`, `dev:web`, `test`, `typecheck`.
- [ ] **Step 3:** Add a placeholder test in `packages/shared` asserting `1+1===2`; run `npm test`. Expected: 1 passed.
- [ ] **Step 4:** Commit `chore: reset repo to empty workspace skeleton`.

### Task 2: Shared lesson schema
**Files:** Create `packages/shared/src/lesson.ts`, `packages/shared/src/lesson.test.ts`.
**Interfaces:** Produces `lessonMetaSchema` (Zod) and `type LessonMeta = { slug: string; order: number; title: Record<'en'|'bn', string> & {bn?: string}; summary: string; videoId?: string; estimatedMinutes: number }`.
- [ ] **Step 1:** Write tests: valid meta parses; negative `order` rejected; missing `en` title rejected; `bn` title optional.
- [ ] **Step 2:** Run; expect FAIL (module missing).
- [ ] **Step 3:** Implement the schema in `lesson.ts`.
- [ ] **Step 4:** Run; expect PASS. Commit `feat(shared): lesson meta schema`.

### Task 3: API skeleton, env and health
**Files:** Create `apps/api/package.json`, `tsconfig.json`, `src/config/env.ts`, `src/app.ts`, `src/index.ts`, `src/app.test.ts`; update `docker-compose.yml` only if ports clash.
**Interfaces:** Produces `createApp(deps: { db: Db }): Express` and `env` (`DATABASE_URL`, `WEB_ORIGIN`, `PORT`, `SESSION_TTL_DAYS`) validated by Zod at startup.
- [ ] **Step 1:** Test `GET /api/v1/health` returns 200 `{status:"ok"}` with a DB ping, and 500 `{status:"error"}` when the ping rejects.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement `createApp` with helmet, credentialed CORS to `WEB_ORIGIN`, cookie-parser, `express.json({limit:"100kb"})`, and the health route.
- [ ] **Step 4:** Run; expect PASS. Commit `feat(api): app factory and health check`.

### Task 4: Database schema and migrations
**Files:** Create `apps/api/src/db/schema.ts`, `src/db/index.ts`, `drizzle.config.ts`, `src/db/schema.test.ts`.
**Interfaces:** Produces tables `users(id uuid pk, email citext unique, passwordHash text, displayName text, timezone text, xp int default 0, language text default 'en', theme text default 'system', createdAt)`, `sessions(id uuid pk, userId fk, tokenHash text unique, expiresAt)`, `lesson_progress(userId, lessonSlug, completedAt, pk(userId, lessonSlug))`, `daily_activity(userId, day date, pk(userId, day))`; exports `Db`.
- [ ] **Step 1:** Test against a real local Postgres (compose): inserting two users whose emails differ only by case violates the unique constraint (uses `citext`).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Define the schema, enable the `citext` extension in the first migration, generate and apply the migration.
- [ ] **Step 4:** Run; expect PASS. Commit `feat(api): initial schema`.

### Task 5: Auth (register, login, logout, me)
**Files:** Create `apps/api/src/auth/{service.ts,routes.ts,middleware.ts}`, `auth.test.ts`.
**Interfaces:** Consumes `Db`. Produces `POST /api/v1/auth/{register,login,logout}`, `GET /api/v1/auth/me`, and `requireUser` middleware setting `req.user: {id, timezone}`. Passwords hashed with argon2id; session token is 32 random bytes, stored as SHA-256 hash; cookie `bs_session` is HttpOnly, SameSite=Lax, Secure in production.
- [ ] **Step 1:** Tests: register then `/me` returns the user; duplicate email (different case) returns 409; wrong password returns 401 with a generic message; password under 10 or over 128 characters returns 400; logout makes the old cookie return 401; expired session returns 401.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement service, routes and middleware with Zod request validation and a basic per-IP login rate limit.
- [ ] **Step 4:** Run; expect PASS. Commit `feat(api): email and password auth with server-side sessions`.

### Task 6: Progress, XP and streaks
**Files:** Create `apps/api/src/progress/{streak.ts,service.ts,routes.ts}`, `progress.test.ts`.
**Interfaces:** Consumes `requireUser`. Produces `POST /api/v1/progress/lessons/:slug/complete` returning `{xpAwarded:number, totalXp:number, streak:number}`; `GET /api/v1/progress` returning completed slugs and the current streak; pure `computeStreak(days: string[], today: string): number` where days are `YYYY-MM-DD` in the learner's timezone. Each lesson awards 10 XP once.
- [ ] **Step 1:** Tests: completing a lesson twice awards XP once; `computeStreak` returns 3 for three consecutive days ending today, keeps a streak ending yesterday, and returns 0 after a two-day gap; a completion at 23:30 in `Asia/Dhaka` counts for that local day even when it is already the next day in UTC.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement; derive the local day with `Intl.DateTimeFormat` and the user's stored timezone.
- [ ] **Step 4:** Run; expect PASS. Commit `feat(api): lesson progress, xp and streaks`.

### Task 7: Web skeleton, i18n and theme
**Files:** Create `apps/web` with Next.js, Tailwind, `src/lib/i18n.ts`, `src/messages/{en,bn}.json`, `src/components/{Navbar,ThemeToggle,LanguageToggle}.tsx`, tests.
**Interfaces:** Produces `t(lang, key)` with fallback to `en` for missing `bn` keys; language and theme persisted in a cookie and, when signed in, saved to the user. Read the Next.js docs bundled in `node_modules` before writing code, since the framework version may differ from what you remember.
- [ ] **Step 1:** Test `t('bn','x')` falls back to the `en` string when `bn` lacks the key.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement. **Step 4:** Run; expect PASS.
- [ ] **Step 5:** Commit `feat(web): skeleton with bilingual UI and theme`.

### Task 8: Content pipeline
**Files:** Create `apps/web/src/lib/content.ts`, `content.test.ts`, `content/foundation/00-welcome/{en,bn}.mdx` as a fixture lesson.
**Interfaces:** Consumes `lessonMetaSchema`. Produces `listLessons(): Promise<LessonMeta[]>` (sorted by `order`), `getLesson(slug: string, lang: 'en'|'bn'): Promise<{meta: LessonMeta; source: string; usedFallback: boolean} | null>`.
- [ ] **Step 1:** Tests: `listLessons` sorts by `order`; a lesson with invalid frontmatter fails the build with the file path in the error; `getLesson(slug,'bn')` returns the `en` text with `usedFallback:true` when `bn.mdx` is absent; an unknown slug returns `null`.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement with gray-matter and the shared schema. **Step 4:** Run; expect PASS. Commit `feat(web): content loader`.

### Task 9: Learner pages
**Files:** Create pages: `/` (landing), `/learn` (course map with progress), `/learn/[slug]` (lesson with Complete button and `VideoPlayer`), `/login`, `/register`; `src/components/VideoPlayer.tsx`; `src/lib/api.ts`.
**Interfaces:** Consumes API routes from Tasks 5-6 and `getLesson`. Unknown slug calls `notFound()`. A `bn` lesson without a translation shows a visible "shown in English" notice.
- [ ] **Step 1:** Component tests: `/learn/[slug]` for a missing slug yields not-found; the fallback notice appears only when `usedFallback` is true; Complete button is disabled for signed-out users and links to login.
- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement. **Step 4:** Run; expect PASS.
- [ ] **Step 5:** Manually run API and web with `docker compose up -d`, register, finish the fixture lesson, and confirm XP and streak update. Commit `feat(web): course map and lesson pages`.

### Task 10: Foundation course content
**Files:** Create `content/foundation/<slug>/{en,bn}.mdx` for about 10 lessons: how the internet works, client and server, HTTP requests and responses, status codes and headers, REST APIs, JSON, databases and SQL basics, authentication and sessions, caching basics, deploying a backend. Three of them carry a `videoId`.
- [ ] **Step 1:** Run the content tests from Task 8 across all lessons: every file validates and every lesson has `en`. Expected: PASS.
- [ ] **Step 2:** Write each lesson with a clear learning goal, one worked example and a short self-check at the end. Videos: storyboard first, animate second; a lesson ships without its video if the video isn't ready, and the player shows a "coming soon" state.
- [ ] **Step 3:** Commit per lesson group: `content: foundation lessons 1-5`, `content: foundation lessons 6-10`.

### Task 11: Deploy
**Files:** Create `docs/deploy.md`, production env examples.
- [x] **Step 1:** Deploy the web app to a free-tier host and the API plus managed Postgres to the cheapest host that fits; set `WEB_ORIGIN` and a production `Secure` cookie. *(Done 2026-12-05: web on Vercel, API on Render, Postgres on Neon, all in or near Singapore.)*
- [x] **Step 2:** Smoke test in production: register, complete a lesson, log out. Record results in `docs/deploy.md`. Commit `docs: deployment notes`. *(Done 2026-12-05; results are in `docs/deploy.md`.)*

---

## Self-review
- **Spec coverage:** spec steps 1 and 2 map to Tasks 1-11. Judge, Python track and payments are intentionally out of scope for this plan; each gets its own plan (spec steps 3-5).
- **Types:** `LessonMeta` (Task 2) is consumed in Tasks 8-9; `Db` (Task 4) in Tasks 3, 5, 6; `requireUser` (Task 5) in Task 6.
- **Review Focus:** each of the five items is pinned to a test in Tasks 4, 5, 6 and 8.
- **Gap noted:** lesson authoring (Task 10) is the real time cost, not the code.

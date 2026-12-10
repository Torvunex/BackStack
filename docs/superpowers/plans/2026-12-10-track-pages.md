# Track Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Signed-in learners pick Node.js or Python, read the 17 written track lessons in that language with a practice quiz, and see their track progress. No switching lock.

**Architecture:**
- The API gains a `user_tracks` table with `GET`/`PUT /api/v1/tracks/me`.
- Track progress reuses `lesson_progress` and `lesson_skips` under slugs prefixed `track-`, and skips become scoped per list.
- The web app adds `/learn/track/[slug]` (MDX rendered with track-aware `Code`/`Only`), a "Choose your track" section and track rows on `/learn`, a "Your track" sidebar item, a track line and Continue in the account menu, and track lessons in search.
- Track lessons that describe the Lab or exam as existing are reworded.

**Tech Stack:**
- Express 5, Drizzle and Postgres (drizzle-kit migrations)
- Zod in `packages/shared`
- Next.js 16.5 App Router, React 19.3, Tailwind v4, next-mdx-remote/rsc
- Vitest: supertest for the API; node + `renderToStaticMarkup` for the web app

**Spec:** `docs/superpowers/specs/2026-12-10-track-pages-design.md`. It builds on `docs/superpowers/specs/2026-12-05-language-tracks-design.md`. Read both. Where they differ, the 2026-12-10 spec (including "Settled after the builder check") wins.

## Global Constraints

- **No switching lock.** A learner can switch track at any time and keeps all progress, because progress slugs don't depend on the track.
- **Progress slugs:** Track lesson progress slugs are `track-<content slug>`, e.g. `track-04-your-first-server`. Foundations slugs are unchanged.
- **Separate counts.** Foundations counts, rows and Continue use only Foundations slugs. Track counts, rows and Continue use only `track-` slugs.
- **Honest copy.** Nothing links to, or describes as existing, the Lab, Lab challenges or the exam. Those are "coming soon".
- **Sign-in.** Track lesson text never reaches signed-out visitors (they are redirected to sign in), and the search file holds only word lists.
- **Quiz.** It is ungraded, nothing is saved or sent, and there's no score.
- **Code on track pages.** A track page shows only the learner's track's `<Code>` and `<Only>` blocks, with no language switch.
- **Copy and names.**
  - English copy lives in `apps/web/src/messages/en.json`.
  - The course is named "Foundations".
  - The tracks are named "Node.js" and "Python".
  - Section names: 1 Getting started, 2 Building an API, 3 Data that lasts, 4 Users and safety, 5 Ready for the real world, 6 Going further.
- **Motion** ≤ 0.4 s, and none under `prefers-reduced-motion`. Reuse the existing tokens, `Tag`, `Button`, `PAGE_NAV`, `LessonRow` and `Icon`. Use only existing `IconName`s.
- **Database.** Tests use only the local Docker database. Never touch Neon. Never read, print or edit `.env`, `.env.neon` or `.claude/launch.json`.
- **Commands:**
  - Web tests: `npx vitest run apps/web/src`
  - API tests: `npx vitest run apps/api/src`
  - Typecheck: `npm run typecheck`
  - Whole suite: `npx vitest run`

## Review Focus

1. **A choice that fails to save.** If `PUT /tracks/me` fails (API asleep or a network error), the chooser shows the generic error and keeps the cards. It never shows a lesson for a track that wasn't saved. Pinned in Task 4: the `TrackChooser` test.
2. **Track lookup unavailable while signed in.** If `GET /tracks/me` fails, `getTrack()` returns `"unavailable"`. The lesson page then shows the chooser prompt, not a crash or a blank page, and `/learn` shows the cards. Pinned in Task 4: the `trackForPage` test.
3. **Saving one skip list must not wipe the other.** Saving Foundations skips keeps track skips, and the reverse. A slug from the other list is rejected with 400. Pinned in Task 2.
4. **Stale or unknown slugs.** `/learn/track/../x`, `/learn/track/99-nope` and `track-99-nope` sent to the progress API all give 404 (or 400 for skips), never a 500. Pinned in Tasks 2 and 4.
5. **A learner with Foundations progress but no track.** The account menu shows no track line, Continue stays on Foundations, and nothing reads `track-` slugs into Foundations' "n of 11". Pinned in Task 3.

---

### Task 1: API: saved track choice

**Files:**
- Modify: `apps/api/src/db/schema.ts` (add `userTracks`)
- Create: `apps/api/drizzle/0002_user_tracks.sql` (generated) and its `meta` snapshot/journal entries
- Create: `apps/api/src/tracks/routes.ts`, `apps/api/src/tracks/service.ts`, `apps/api/src/tracks/tracks.test.ts`
- Modify: `apps/api/src/app.ts` (mount at `/api/v1/tracks`)
- Modify: `packages/shared/src/track.ts` (`TRACKS`, `Track`, `trackPutSchema`), `packages/shared/src/track.test.ts`

**Interfaces:**
- Produces (shared):
  - `export const TRACKS = ["node", "python"] as const`
  - `export type Track = (typeof TRACKS)[number]`
  - `export const trackPutSchema = z.object({ track: z.enum(TRACKS) })`
- Produces (API):
  - `GET /api/v1/tracks/me` returns `200 { track: Track | null }`
  - `PUT /api/v1/tracks/me {track}` returns `200 { track }`, or `400 { error: "Invalid input" }`
  - Both return 401 when signed out, via `requireUser`.
- Produces (DB) table `user_tracks`:
  - `user_id uuid primary key references users(id) on delete cascade`
  - `track text not null`, with `check (track in ('node','python'))` named `user_tracks_track_check`
  - `chosen_at timestamptz not null default now()`

- [ ] **Step 1: Write the failing tests** in `apps/api/src/tracks/tracks.test.ts`. Follow the setup in `progress.test.ts`: `createApp({... db ...})`, register with `timezone: "Asia/Dhaka"`, use supertest agent cookies, and truncate `user_tracks` in `beforeEach`.
  - `"GET /me is null before a choice"`: expect `{ track: null }`.
  - `"PUT /me saves and GET returns it"`: PUT `{track:"python"}` returns `{track:"python"}`, then GET returns `{track:"python"}`.
  - `"PUT /me replaces an earlier choice"`: node, then python, then GET gives `"python"`, and exactly one `user_tracks` row exists for the user.
  - `"PUT /me rejects other tracks"`: `{track:"ruby"}`, `{}` and `{track:1}` each give 400.
  - `"signed out gets 401"`: GET and PUT without a cookie give 401.
  - In `track.test.ts`: `trackPutSchema` accepts node and python, and rejects `"Node"`.
- [ ] **Step 2: Run them and confirm they fail.** Run `npx vitest run apps/api/src/tracks packages/shared`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.**
  - In `service.ts`:
    - `getTrack(db: Db, userId: string): Promise<Track | null>`
    - `setTrack(db, userId, track: Track): Promise<Track>`, an upsert on `user_id` that sets `track` and `chosen_at = now()`.
  - In `routes.ts`: `tracksRouter(db: Db)`, shaped like `onboarding/routes.ts`.
  - In `app.ts`: mount it next to `/api/v1/progress`.
  - Generate the migration with `cd apps/api && npx drizzle-kit generate --name user_tracks`. Only the local database URL may be in the environment. Check that the SQL creates exactly the table above.
  - Apply it locally with `npm run db:migrate -w @backstack/api` against Docker Postgres.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run apps/api/src packages/shared`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(api): save each learner's track choice (user_tracks)`

### Task 2: API: track lessons count as real lessons; skips per list

**Files:**
- Modify: `apps/api/src/progress/lessons.ts`, `apps/api/src/progress/lessons.test.ts`
- Modify: `apps/api/src/progress/routes.ts`, `apps/api/src/progress/service.ts` (`setSkips`), `apps/api/src/progress/progress.test.ts`
- Modify: `packages/shared/src/account.ts` (`skipsPutSchema`), `packages/shared/src/account.test.ts`

**Interfaces:**
- Produces:
  - `export const TRACK_PREFIX = "track-"`, from `packages/shared/src/track.ts`. Later web tasks import it.
  - `loadLessonSlugs(root)` returns the Foundations slugs ∪ `track-<slug>` for every `content/tracks/<slug>/en.mdx`. A missing `tracks` folder adds nothing.
  - `skipsPutSchema = z.object({ scope: z.enum(["foundation","track"]).default("foundation"), slugs: ... })`. The cap of 100 stays.
  - `setSkips(db, userId, slugs, scope: "foundation" | "track")` deletes and replaces only that scope's skips. Track scope means `lesson_slug LIKE 'track-%'`; foundation scope means `NOT LIKE 'track-%'`.
  - The route returns 400 `"Unknown lesson"` when a slug is unknown or belongs to the other scope.

- [ ] **Step 1: Write the failing tests.**
  - `lessons.test.ts`:
    - `"includes track lessons with the track- prefix"`: the real root has `track-04-your-first-server` and `00-welcome`, and size ≥ 28.
    - `"a content root without tracks still loads Foundations"`: the existing tmp-root test still gives `["real"]`.
  - `progress.test.ts`: add `"track-t1"` and `"track-t2"` to the test `lessonSlugs` set.
    - `"completing a track lesson records it"`: POST `/lessons/track-t1/complete` returns 200, and GET `/` lists `track-t1` in `completed`.
    - `"unknown track slug is 404"`: POST `/lessons/track-nope/complete` returns 404.
    - `"track skips leave foundation skips alone"`: PUT `{slugs:["a"]}`, then PUT `{scope:"track", slugs:["track-t2"]}`. GET gives `skipped` `["a","track-t2"]`. Then PUT `{scope:"track", slugs:[]}`, and GET gives `["a"]`.
    - `"foundation skips leave track skips alone"`: the mirror image.
    - `"a slug from the other list is 400"`: PUT `{scope:"track", slugs:["a"]}` and PUT `{slugs:["track-t1"]}` both give 400.
- [ ] **Step 2: Run them and confirm they fail:** `npx vitest run apps/api/src/progress packages/shared`.
- [ ] **Step 3: Implement** the interfaces above. `findContentRoot` is unchanged.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run apps/api/src packages/shared`.
- [ ] **Step 5: Commit:** `feat(api): track lessons in progress; skips saved per list`

### Task 3: Web data: track choice, track progress and Continue

**Files:**
- Create: `apps/web/src/lib/trackCourse.ts`, `apps/web/src/lib/trackCourse.test.ts`
- Modify: `apps/web/src/lib/session.ts` (`getTrack`)
- Modify: `apps/web/src/lib/course.ts` (widen types to `{ slug: string; order: number }`; behaviour unchanged)
- Modify: `apps/web/src/components/sidebar/AccountMenu.tsx`, `apps/web/src/components/sidebar/Sidebar.tsx`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/sidebar/sidebar.test.tsx`
- Modify: `apps/web/src/messages/en.json`

**Interfaces:**
- Consumes: `TRACK_PREFIX`, `Track`, `TrackLessonMeta` (shared); `listTrackLessons()` (`lib/tracks.ts`); `nextUp`, `rowStates` (`lib/course.ts`).
- Produces, in `lib/trackCourse.ts`:
  - `trackKey(slug: string): string`, giving `"track-" + slug`
  - `trackHref(slug: string): string`, giving `/learn/track/${slug}`
  - `asTrackProgress(lessons: TrackLessonMeta[]): TrackLessonMeta[]`, the same lessons with `slug` replaced by `trackKey(slug)` for use with `nextUp` and `rowStates`
  - `foundationOnly(progress: Progress): Progress`, which drops `track-` slugs from `completed` and `skipped`
  - `trackLessonCount(progress: Progress | null, lessons: TrackLessonMeta[]): number`, the completed `track-` slugs that match a lesson
  - `trackMinutes(lessons): number`, the sum of `estimatedMinutes`. `/learn` shows hours as `Math.round(min / 60)`.
  - `SECTION_KEYS: Record<1|2|3|4|5|6, string>`, mapping to `"track.section1"`…`"track.section6"`
  - `continueTarget({ lessons, trackLessons, track, progress }): { href: string; title: string } | null`, which follows the spec's rule. When `track` is set and either every Foundations lesson is completed or skipped, or any `track-` slug is completed, it gives the next track lesson (`trackHref`). Otherwise it gives the next Foundations lesson (`/learn/<slug>`). It returns null when both are finished, or when there's no progress.
- Produces, in `lib/session.ts`: `getTrack = cache(async (): Promise<Track | null | "unavailable">)`. No cookie or a 401 gives `null`. A timeout or 5xx gives `"unavailable"`.
- Produces, in `AccountMenu`:
  - New props `track: Track | null` and `trackLessons: TrackLessonMeta[]`.
  - `MenuProgress` shows a second line, `track.menuLine` (`"{track} track · {n} of {total}"`), with a bar, only when `track` is set.
  - `menuLinks(next: { href: string; title: string } | null)` now takes `continueTarget`'s result.
- Produces, in `Sidebar`: a "Your track" `NavLink` (`nav.track`) to `/learn#track`, after Foundations.
- **Copy:**
  - `nav.track`: `"Your track"`
  - `track.menuLine`: `"{track} track · {n} of {total}"`
  - `track.node`: `"Node.js"`, `track.python`: `"Python"`
  - `track.section1`…`track.section6`: the six section names from Global Constraints

- [ ] **Step 1: Write the failing tests** in `trackCourse.test.ts`, using real-shaped fixtures: 3 Foundations lessons `f1`–`f3` and 3 track lessons `t1`–`t3` in sections 1, 1 and 2.
  - `continueTarget`:
    - No track and Foundations half done: next Foundations lesson.
    - Track `"node"`, Foundations not finished, no track lesson done: next Foundations lesson.
    - Track `"node"`, every Foundations lesson completed or skipped: `{ href: "/learn/track/t1", title: <t1 title> }`.
    - Track set and `track-t1` completed while Foundations is unfinished: `/learn/track/t2`.
    - Everything finished: `null`.
    - `progress` null: `null`.
  - `foundationOnly` removes `track-t1` from both lists and keeps `f1`.
  - `trackLessonCount` ignores `track-gone` (not in the lessons) and counts `track-t1`.
  - `trackKey("04-x")` is `"track-04-x"`, and `trackHref("04-x")` is `"/learn/track/04-x"`.
  - In `sidebar.test.tsx`:
    - `MenuProgress` with track `"python"`, 1 of 3 track lessons done, and Foundations 3 of 3 renders `"Foundations · 3 of 3"` and `"Python track · 1 of 3"`.
    - With `track: null` it has no `"track ·"` text (Review Focus 5).
    - Foundations' count ignores `track-` slugs.
    - `Sidebar` renders a link to `/learn#track` with the text `"Your track"`.
- [ ] **Step 2: Run them and confirm they fail:** `npx vitest run apps/web/src/lib/trackCourse.test.ts apps/web/src/components/sidebar`.
- [ ] **Step 3: Implement** the interfaces above. `layout.tsx` fetches `getTrack()` and `listTrackLessons()` alongside the existing calls. It passes `track === "unavailable" ? null : track` to the sidebar and menu.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run apps/web/src`, then `npm run typecheck`.
- [ ] **Step 5: Commit:** `feat(web): track progress and Continue in the account menu; Your track nav item`

### Task 4: Web: track lesson page, chooser and practice quiz

**Files:**
- Create: `apps/web/src/app/learn/track/[slug]/page.tsx`
- Create: `apps/web/src/components/track/trackMdx.tsx` (`trackComponents`), `apps/web/src/components/track/TrackChooser.tsx`, `apps/web/src/components/track/PracticeQuiz.tsx`, `apps/web/src/components/track/ChallengeNote.tsx`, `apps/web/src/components/track/track.test.tsx`
- Modify: `apps/web/src/components/CompleteControl.tsx` and `CompleteButton.tsx` (take the progress slug separately from the page path)
- Modify: `apps/web/src/messages/en.json`

**Interfaces:**
- Consumes: `getTrack`, `trackKey`, `trackHref`, `SECTION_KEYS` (Task 3); `getTrackLesson`, `listTrackLessons` (`lib/tracks.ts`); `lessonGate`, `loginHref`, `welcomeRedirect` (`lib/access.ts`). `lessonGate(session, trackKey(slug))` works as is, because track slugs are never free.
- Produces:
  - `trackComponents(track: Track): { Code, Only }`. These are server components.
    - `<Code node>` / `<Code python>` render their children only when the flag matches `track`.
    - `<Only node>` / `<Only python>` do the same for prose.
  - `TrackChooser({ lang, current: Track | null, variant: "cards" | "prompt", signedIn: boolean })` is a client component.
    - `"cards"` shows two cards: name, one line, "17 lessons · about {h} hours", and a button that reads "Choose Node.js", "Your track" (disabled when current), or "Switch to Node.js".
    - `"prompt"` shows a short heading and two buttons.
    - The click handler is `PUT /api/v1/tracks/me` via `apiRequest`. On success it calls `router.refresh()`. On failure it shows `auth.error.generic` with `role="alert"` and changes nothing.
    - When signed out, the cards' buttons are links to `/register?next=/learn`.
  - `trackForPage(t: Track | null | "unavailable"): Track | null`, exported from `trackMdx.tsx`, maps `"unavailable"` to `null`. The page shows the prompt whenever it returns `null`.
  - `quizFeedback(q: QuizQuestion, picked: number): { correct: boolean; why: string }`, a pure function exported from `PracticeQuiz.tsx`.
  - `PracticeQuiz({ lang, questions })`: one `role="radiogroup"` per question, labelled by the question text, with native radio inputs. Picking an option shows `"Right."` or `"Not quite."` plus `why` in an `aria-live="polite"` region. There's no score and no network.
  - `ChallengeNote({ lang, slugs })` renders nothing for an empty list. Otherwise it shows the heading `"Lab challenge: coming soon"` and a line per slug from `challengeTitle(slug)`. There are no links. `challengeTitle(slug: string)` drops the leading number and turns dashes into spaces, e.g. `"01-health-check"` becomes `"Health check"`.
  - `CompleteControl({ lang, progressSlug, pagePath, signedIn, completed })`, where Foundations passes `progressSlug = slug` and `pagePath = /learn/<slug>`. `CompleteButton({ lang, progressSlug })`.
  - The page at `/learn/track/[slug]`:
    1. Run the gate first (login or waking), as `learn/[slug]` does, then `welcomeRedirect`.
    2. `getTrackLesson(slug)` returning null calls `notFound()`.
    3. If `getTrack()` is null or `"unavailable"`, render the back link, the title and `TrackChooser variant="prompt"`, with no lesson body.
    4. Otherwise render:
       - a header of `track.position` (`"Section {s} · Lesson {n} of {total}"`) and the minutes
       - the MDX with `trackComponents(track)`
       - `ChallengeNote`
       - `PracticeQuiz`
       - `CompleteControl` with `progressSlug = trackKey(slug)`
       - a next-lesson link to `trackHref(next)`
       - `CommunityLink variant="lesson"`
    5. The back link goes to `/learn#track` with `lesson.back`.
- **Copy:**
  - `track.position`: `"Section {s} · Lesson {n} of {total}"`
  - `track.choose`: `"Choose your track"`
  - `track.chooseLead`: `"Same 17 lessons in either language. You can switch any time and keep your progress."`
  - `track.promptTitle`: `"Choose your track to read this lesson"`
  - `track.promptLead`: `"The lessons are the same in both languages; only the code changes. You can switch later."`
  - `track.nodeLine`: `"Great for web apps and JavaScript you already see in the browser."`
  - `track.pythonLine`: `"Great for readable code and a gentle start."`
  - `track.meta`: `"{n} lessons · about {h} hours"`
  - `track.pick`: `"Choose {track}"`, `track.current`: `"Your track"`, `track.switch`: `"Switch to {track}"`
  - `track.signUp`: `"Sign up free to choose"`
  - `track.quizTitle`: `"Check yourself"`, `track.quizLead`: `"A quick practice quiz. Nothing is scored or saved."`
  - `track.right`: `"Right."`, `track.wrong`: `"Not quite."`
  - `track.challengeSoon`: `"Lab challenge: coming soon"`
  - `track.challengeLine`: `"When the Lab opens, a challenge here will check this for you: {title}."`

- [ ] **Step 1: Write the failing tests** in `track.test.tsx`, rendering to static markup.
  - `trackComponents("node")`: a `Code` with `node` renders its child and one with `python` renders nothing. `trackComponents("python")` is the mirror. `Only` behaves the same way.
  - `trackForPage("unavailable")` and `trackForPage(null)` give `null`, and `trackForPage("python")` gives `"python"`.
  - `quizFeedback({q,options:["a","b"],answer:1,why:"w"}, 1)` gives `{correct:true, why:"w"}`, and picking 0 gives `{correct:false, why:"w"}`.
  - `PracticeQuiz` with 2 questions renders 2 `role="radiogroup"` groups and the text `"Nothing is scored or saved."`. Its markup contains no `<form` and no `action=`.
  - `ChallengeNote`:
    - `slugs=[]` renders `""`.
    - `["01-health-check"]` contains `"Lab challenge: coming soon"` and `"Health check"`, and no `href`.
  - `TrackChooser`:
    - `variant="cards"` with `current="node"` renders `"Your track"` on a disabled button and `"Switch to Python"`.
    - With `current=null` it renders `"Choose Node.js"` and `"Choose Python"`.
    - When signed out, it renders links to `/register?next=/learn`.
  - Review Focus 1: export a pure `chooseTrack(track, request = apiRequest): Promise<boolean>` from `TrackChooser.tsx`. Test that a request that rejects, or resolves `{ ok: false }`, gives `false`, and `{ ok: true }` gives `true`. The component shows the alert when it gets `false`.
  - In the CompleteControl test, already in `components/lesson.test.tsx`, update the calls to the new props. A signed-out render links to `/register?next=%2Flearn%2F00-welcome`.
- [ ] **Step 2: Run them and confirm they fail:** `npx vitest run apps/web/src/components`.
- [ ] **Step 3: Implement** the components, the page, and the CompleteControl/CompleteButton prop change, including its caller in `learn/[slug]/page.tsx`.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run apps/web/src` and `npm run typecheck`. Then build: `npm run build -w @backstack/web`. Expected: `/learn/track/[slug]` is listed as dynamic.
- [ ] **Step 5: Commit:** `feat(web): track lesson pages with practice quiz and track chooser`

### Task 5: Web: "Choose your track" and track rows on /learn; track skip mode

**Files:**
- Modify: `apps/web/src/app/learn/page.tsx`
- Modify: `apps/web/src/components/course/LessonRow.tsx` (type the lesson as `Pick<LessonMeta, "title" | "summary" | "estimatedMinutes">`), `apps/web/src/components/course/SkipMode.tsx` (`scope` prop)
- Create: `apps/web/src/components/track/TrackSections.tsx`
- Modify: `apps/web/src/components/course/course.test.tsx`, `apps/web/src/messages/en.json`

**Interfaces:**
- Consumes: `TrackChooser` (Task 4); `asTrackProgress`, `trackHref`, `trackMinutes`, `SECTION_KEYS`, `getTrack`, `trackLessonCount` (Task 3); `rowStates` (`lib/course.ts`).
- Produces:
  - `TrackSections({ lang, lessons, progress })` renders the six sections in order. Each has an `h3` section label (`track.sectionLabel` = `"Section {n} · {name}"`) and an `<ol>` of `LessonRow`s, with `state` from `rowStates(asTrackProgress(lessons), progress)` and `href` from `trackHref(slug)`. Rows get `free={false}`, so they show only status tags.
  - `SkipMode({ lang, lessons, completed, skipped, scope: "foundation" | "track", backHref: string })`. Its body is `{ scope, slugs }`. It ticks and filters only its own scope's slugs, and after saving it goes to `backHref`.
  - On `/learn`, after the Foundations list, `<section id="track" aria-labelledby=...>` contains:
    - a kicker (`nav.track`), an `h2` (`track.choose`) and a lead (`track.chooseLead`)
    - `TrackChooser variant="cards"`
    - when a track is chosen and the learner is signed in: the progress line (`track.progress` = `"{done} of {total} completed"`), a skip link to `/learn?mode=skip&list=track` (`learn.skipLink`), and `TrackSections`
  - `?mode=skip&list=track` renders `SkipMode scope="track"` over the track lessons, using prefixed slugs, with `backHref="/learn#track"`. Plain `?mode=skip` keeps the Foundations behaviour with `scope="foundation"`.
  - Foundations' count on `/learn` uses `foundationOnly(progress)`.
- **Copy:**
  - `track.sectionLabel`: `"Section {n} · {name}"`
  - `track.progress`: `"{done} of {total} completed"`

- [ ] **Step 1: Write the failing tests** in `course.test.tsx`.
  - `TrackSections` with 3 lessons (sections 1, 1, 2) and progress `{completed:["track-t1"], skipped:[]}`:
    - It renders `"Section 1 · Getting started"` and `"Section 2 · Building an API"`.
    - t1 shows `"Review"` and t2 shows `"Next up"`.
    - The links go to `/learn/track/t1`, and so on.
    - It contains no `"Open to everyone"`.
  - `SkipMode scope="track"` renders only the lessons it's given. A pure `skipBody(scope, ticked)` exported from `SkipMode.tsx` gives `{ scope: "track", slugs: [...] }`.
  - The `/learn` Foundations count with progress `{completed:["01-x","track-t1"]}` counts 1. Test this through the existing `mapNotices` or the `learn.progress` computation; extract a small pure `foundationDone(progress, lessons)` if needed.
- [ ] **Step 2: Run them and confirm they fail:** `npx vitest run apps/web/src/components/course`.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run apps/web/src` and `npm run typecheck`.
- [ ] **Step 5: Commit:** `feat(web): choose a track and see its sections on /learn; skip mode per list`

### Task 6: Web: search covers track lessons

**Files:**
- Modify: `apps/web/src/lib/search.ts`, `apps/web/src/lib/search.test.ts`, `apps/web/src/app/search-index.json/route.ts`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/shell/SearchPalette.tsx`

**Interfaces:**
- Consumes: `trackKey`, `trackHref` (Task 3); `buildSearchIndex` (unchanged signature; it is given `{ meta: { ...meta, slug: trackKey(slug) }, source }`); `loginHref` (`lib/access.ts`).
- Produces:
  - `SearchItem = { slug: string; title: string; summary: string; href: string }`.
  - `toSearchItems(lessons)` sets `href` to `/learn/<slug>`.
  - New `toTrackSearchItems(lessons: TrackLessonMeta[])` gives `slug: trackKey(slug)`, `href: trackHref(slug)`, and the title and summary unchanged.
  - `searchHref(item: SearchItem, signedOut: boolean): string` returns `item.href`. For signed-out visitors it returns `loginHref(item.href)`, unless the slug is free. Use `isFree(item.slug)`.
  - The search index route emits Foundations docs, then track docs keyed `track-…`.
  - The layout passes `[...toSearchItems(lessons), ...toTrackSearchItems(trackLessons)]`.

- [ ] **Step 1: Write the failing tests** in `search.test.ts`.
  - `searchLessons` over the real Foundations and track items, with docs built from real content: "zod" hits a track lesson with `href` starting `/learn/track/`. "cookie" still hits the Foundations lessons first.
  - `searchHref({slug:"track-04-x", href:"/learn/track/04-x", ...}, true)` gives `"/login?next=%2Flearn%2Ftrack%2F04-x"`. Signed in, it gives `"/learn/track/04-x"`. For `00-welcome`, signed out, it gives `"/learn/00-welcome"`.
  - The index for a track doc has `slug` starting `track-` and contains no sentence text: no section word list contains a space.
- [ ] **Step 2: Run them and confirm they fail:** `npx vitest run apps/web/src/lib/search.test.ts`.
- [ ] **Step 3: Implement** the interfaces above. The palette navigates with `searchHref`.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run apps/web/src` and `npm run typecheck`.
- [ ] **Step 5: Commit:** `feat(web): search finds track lessons`

### Task 7: Content and copy: honest Lab/exam wording; tracks are live

**Files:**
- Modify: `content/tracks/{01,04,07,08,09,11,13,17}-*/en.mdx`, `content/foundation/00-welcome/en.mdx`, `apps/web/src/messages/en.json`
- Modify: `apps/web/src/lib/content.test.ts` (or `tracks.test.ts`, wherever the track content tests live)

**Interfaces:** none (content only). `findCodePairProblems` must still pass for every track lesson.

- [ ] **Step 1: Write the failing content tests**, `"track lessons don't describe the Lab or exam as built"`. Over every `content/tracks/*/en.mdx` body, assert there's no match for:
  - `/^#{1,4}\s*Your (first )?challenges?\b/im`
  - ``/\bOpen `[^`]+` in the Lab\b/``
  - `/\bdo the \*\*\d\d-[a-z-]+\*\* challenge\b/i`
  - `/\b64 KB\b/`
  - `/\bThe track ends with an exam\b/`
  - and no `Foundation course` (singular) in any track lesson

  Copy tests in the same file:
  - `en.json` `home.topic3Body` and `home.feat3Body` don't match `/coming soon|once the tracks open/i`.
  - `home.topic4Body` still contains `Coming soon: the Lab`.
  - `00-welcome` has no `/tracks?[^.]*coming soon/i`.
- [ ] **Step 2: Run them and confirm they fail:** `npx vitest run apps/web/src/lib`.
- [ ] **Step 3: Reword the passages.**
  - Keep what each challenge will check, as a preview. For example: "When the Lab opens, a challenge here will check your health-check server."
  - Turn "Your challenge" headings into "Coming soon: a Lab challenge" or fold them into the text.
  - In 13, replace the exam description with one or two sentences: the track will end with a project exam, built with the Lab. Cut the submission rules.
  - In 01, change "Foundation course" to "Foundations", and correct the stated length.
  - In `en.json`:
    - `home.topic3Body`: `"Eleven Foundations lessons explain how the web works. Then pick a Node.js or Python track and build a real API."`
    - `home.feat3Body`: `"Same lessons in either language. Pick Node.js or Python and switch any time."`
  - In `00-welcome` "What comes next": `"After Foundations, choose a track: **Node.js** or **Python**. Both teach the same 17 lessons; only the code differs."`
  - Change only these passages. Code blocks stay byte-identical.
- [ ] **Step 4: Run the tests and confirm they pass:** `npx vitest run` (the whole suite, since content tests span apps).
- [ ] **Step 5: Commit:** `fix(content): Lab and exam are coming soon in track lessons; tracks are live`

### Task 8: End-to-end check in the browser (controller)

**Files:** none, unless a fix is needed.

- [ ] **Step 1:** Run `npx vitest run`, `npm run typecheck` and `npm run build -w @backstack/web`. All must be green.
- [ ] **Step 2:** Apply the migration to local Docker Postgres. Restart the `api` and `web` preview servers, and sign in with a local test account.
- [ ] **Step 3:** Check these at 1024px and 375px:
  1. `/learn` shows the cards. Choosing Node.js shows the six sections and "Switch to Python".
  2. Open lesson 04. Only Node code shows, the challenge note says coming soon, and the quiz answers right and wrong with the why.
  3. Mark the lesson complete, check that the account menu shows "Node.js track · 1 of 17", and check Continue.
  4. Switch to Python. Lesson 04 now shows Python code and keeps its completion.
  5. Run track skip mode, and confirm Foundations skips survive.
  6. Search for "zod".
  7. Signed out, `/learn/track/04-your-first-server` redirects to login.
  8. `/learn/track/99-nope` gives a 404.
  9. Lesson 01 shows its link back to Foundations.
  10. There's no horizontal scroll at 375px.
- [ ] **Step 4:** Fix anything found, as a separate commit (`fix(web): …`). Then hand off to the final review.

**Owner step before merging:** run `0002_user_tracks.sql` on Neon with the direct (non-pooled) URL, as with 0001. `drizzle-kit migrate` needs `DATABASE_URL` set to Neon in a `pwsh` session.

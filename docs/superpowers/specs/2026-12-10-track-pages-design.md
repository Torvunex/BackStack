# Track pages (the track system): design

Date: 2026-12-10. Status: draft for the owner's approval.

This builds the third piece of `2026-12-05-language-tracks-design.md` (the "Track system" plan). That design was approved, but the site changed after it was written: the landing and shell redesign, the removal of XP, and the review fixes. This document says what to build now and where it departs from the earlier design. Anything not mentioned here follows the earlier design.

## Intent and why

The 17 Node.js/Python track lessons are written (`content/tracks/`), but no page shows them. The landing page currently says the tracks are "coming soon". An outside reviewer flagged "Pick Node.js or Python and build a real API" as a broken promise.

This project makes the promise true. A signed-in learner:
- picks a language
- reads the 17 lessons in that language
- answers each lesson's practice quiz
- marks lessons complete or skipped
- sees their track progress

Who it's for: beginners who finished, or skipped, Foundations and want to build a real API.

## Goals

1. **Choosing a track.**
   - `/learn` shows Foundations first, then a **"Choose your track"** section with two cards: Node.js and Python. Each card has one line on what the language is good for, plus "17 lessons · about N hours", where N comes from the lessons' `estimatedMinutes`.
   - Choosing saves the track to the account.
   - After a choice, `/learn` shows the chosen track's six sections with their lesson rows (the same rows as Foundations: Start/Review, tags, minutes, whole row clickable). The other card shows **"Switch to Python"** or **"Switch to Node.js"**.
   - Choosing a track does not require finishing Foundations.
2. **No switching lock for now** (owner decided). A learner can switch at any time.
   - Completed and skipped lessons carry over, because lesson content and progress are shared by both languages.
   - The lock in the earlier design (locked from the first completed lesson in Section 2 onward, until the exam is passed) is **not built**, because the exam doesn't exist yet. It ships with the exam.
3. **Track lesson pages** at `/learn/track/<slug>`.
   - They render the lesson MDX. Each `<Code node>` / `<Code python>` pair shows **only the learner's track**, with no switch. `<Only node>` / `<Only python>` prose shows only for that track.
   - A signed-in learner with no track chosen sees a short **"Choose your track"** prompt with the two cards at the top instead of the lesson. Picking a card shows the lesson.
   - Signed-out visitors are sent to sign in, like every Foundations lesson except 00.
   - The page has the same header, "Mark as complete", next-lesson link and community line as Foundations lessons.
   - The header reads "Section N · Lesson M of 17 · X min".
   - T1 links back to Foundations for anyone who skipped it. That link is already in the content; just check it renders.
4. **Practice quiz** at the end of each track lesson, from the frontmatter `quiz` (2–4 questions, each with options, the correct answer and a one-line `why`).
   - Ungraded and not saved. Picking an option immediately marks it right or wrong and shows the `why`.
   - Keyboard accessible: the options are a radio group per question.
   - No score, no XP, nothing sent to the server.
5. **Lab challenges: honest placeholders.** Lessons with `challenges` in their frontmatter show a small "Lab challenge: coming soon" note naming what it will check, from the challenge slug's plain title. They never link to anything.
6. **Progress.**
   - Track lessons are completed and skipped through the existing progress API.
   - The account menu shows a second progress line under Foundations: **"Node.js track · n of 17"** (or Python), with a bar and Continue pointing at the next track lesson once Foundations is done or skipped. When no track is chosen, the line doesn't show.
   - Skip mode works on the track list as it does on Foundations.
   - The daily streak counts track lessons too, through the existing completion path.
7. **Search** includes track lessons. Results show the lesson with "in: <section>" and link to `/learn/track/<slug>`. The search file still holds only word lists, never readable text.
8. **Navigation and copy.**
   - The sidebar keeps its headline items. "Foundations" stays, linking to `/learn`. A new **"Your track"** item links to the chosen track's section on `/learn`, or to the "Choose your track" section when none is chosen.
   - The landing copy that says tracks are "coming soon" is switched back to present tense (`home.topic3Body`, `home.feat3Body`), and lesson 00's "What comes next" stops saying "coming soon" for tracks. The Lab and exam stay "coming soon".
   - `content/tracks/01-your-tools` says "Foundation course" and "about an hour"; change these to "Foundations" and the real length.

## Data (API)

- **New table `user_tracks`:** `user_id` (FK to users, cascade), `track` (`node` | `python`, with a check constraint), `chosen_at`. Primary key `user_id`, one row per user. The current track is that row.
  - The earlier design's `committed_at` and `exam_passed_at` columns are left out until the exam and lock ship; they'll be added then with a migration.
- **Endpoints**, both requiring sign-in:
  - `GET /api/v1/tracks/me` returns `{ track: "node" | "python" | null }`.
  - `PUT /api/v1/tracks/me {track}` upserts and returns `{ track }`. An invalid track gives 400.
- **Track lesson progress** reuses `lesson_progress` and `lesson_skips`, with slugs prefixed **`track-`** (e.g. `track-05-routes-and-methods`).
  - This departs from the earlier design's `track/`, because the progress API's slug pattern and URL path don't allow a slash.
  - Foundations slugs start with a digit, so `track-` can never collide.
  - The API's known-lesson check (`apps/api/src/progress/lessons.ts`) must also accept the track slugs, read from `content/tracks`.
- **Migration** `0002_user_tracks.sql`, generated with drizzle-kit. The owner runs it on Neon before merging, as last time.

## Non-goals

- The track exam, Lab challenges, the judge, and the switching lock: all come with the Lab (Plan 2).
- Python in the judge.
- Videos and Bengali for track lessons.
- Certificates, paid tracks.
- Changing lesson wording, beyond the "Foundation course" fix in T1.

## Anti-goals

- A learner stuck in a language, or losing progress by switching.
- Showing both languages' code on a track page (confusing); the in-lesson switch exists only on Foundations' "In real code" boxes.
- Anything that links to an unbuilt Lab or exam, or describes it as existing.
- Track lesson text reaching signed-out visitors, or the search file holding readable text.
- Quiz answers sent to or stored on the server, or presented as a grade.

## Constraints

- Same stack and conventions as the rest of `apps/web`:
  - Next.js 16.5 App Router, Tailwind v4, and the existing tokens, `Tag`, `Button` and `PAGE_NAV`
  - English copy in `en.json`
  - Vitest in node with `renderToStaticMarkup`
- API: Express 5, Drizzle, Postgres, Zod schemas in `packages/shared`.
- Tests never touch Neon (local Docker database only).
- Reuse, don't duplicate: the lesson row (`LessonRow`, `rowStates`), the lesson page layout, `CompleteControl`, skip mode, the account menu's progress line, the search index builder.
- The track loader and validator already exist: `apps/web/src/lib/tracks.ts` (`listTrackLessons`, `getTrackLesson`, the `<Code>`/`<Only>` pairing check). So do the frontmatter schema (`trackLessonMetaSchema`) and the content tests.
- Motion ≤ 0.4 s, and none under reduced motion.

## Approaches

**For switching** (owner picked A):
- **A. No lock now.** Free switching, progress kept, the lock ships with the exam.
- B. A lock with a temporary escape (one switch after Section 1). Rejected: an extra rule to explain, built only to be removed.
- C. The lock as designed. Ruled out: with no exam there would be no way to unlock.

**For showing code on track pages** (from the earlier, approved design): render only the learner's track. Rejected: reusing the Foundations switch on track pages, because two languages side by side in a whole lesson confuse beginners, and the learner already chose.

**For the slug prefix (my call):** `track-` instead of `track/`, so the existing slug pattern and routes work unchanged.

## Decided by the owner

- Build the track pages now.
- No switching lock until the exam exists; switching keeps progress.
- (From the earlier design:) the same 17 lessons for both languages, one file per topic, choosing a track doesn't require Foundations, and track lessons need sign-in.

## My calls (owner can override)

- **Account menu:** track progress sits under Foundations' progress, since the sidebar no longer has a progress box.
- **Sidebar:** a new "Your track" item.
- **Lab challenges:** a "coming soon" note per lesson, with no link.
- **Quiz:** instant feedback, ungraded, not saved.
- **Progress slugs:** prefixed `track-`.
- **Database:** `user_tracks` holds only `user_id`, `track`, `chosen_at` until the exam.
- **Landing copy and lesson 00:** "coming soon" for tracks is switched back to present tense.
- **Card copy:** Node.js "Great for web apps and JavaScript you already see in the browser"; Python "Great for readable code and a gentle start". The builder may polish the wording.

## Settled after the builder check (my calls)

- **Lesson prose about the Lab and the exam.** Several track lessons talk about Lab challenges and the exam as if they exist:
  - 04: "Then go and do the 01-health-check challenge" and a "Your first challenge" heading
  - 09: "Open 05-persist-notes in the Lab"
  - 13: describes the exam and its submission rules
  - 07, 08, 11 and 17: "Your challenge(s)" headings

  These passages are reworded to honest "coming soon" wording. For example, "When the Lab opens, a challenge here will check your server", or "The track will end with an exam, built with the Lab". This keeps what each challenge will check, as a preview. It widens the non-goal "changing lesson wording" to cover exactly these passages, because the honest-copy anti-goal outranks it. The exam's detailed submission rules are cut from 13 for now; they return with the exam.
- **Progress counts per list.** Foundations' "n of 11", its Continue and its rows count only Foundations slugs. The track's count, Continue and rows count only `track-` slugs. Every web consumer of the flat progress list filters by the lesson list it shows.
- **Skips per list.** `PUT /progress/skips` gains an optional `scope: "foundation" | "track"`, defaulting to `"foundation"`. It replaces only that scope's skips, so saving one list never wipes the other. The cap of 100 stays.
- **Known lessons.** The API rejects unknown `track-` slugs exactly as it rejects unknown Foundations slugs: 404 on complete, 400 on skips. At startup it reads both `content/foundation` and `content/tracks`, and the content-root lookup finds the folder that holds both.
- **One Continue in the account menu.** If a track is chosen and either Foundations is all done or skipped, or any track lesson is completed, Continue points at the next track lesson. Otherwise it points at the next Foundations lesson. The track line always shows its bar once a track is chosen.
- **Landing points.**
  - The "Your track" sidebar item, and the "Switch" and card choices on `/learn`, land on `/learn#track`.
  - Choosing from the prompt on a track lesson page saves, then refreshes the same lesson.
- **Section names** come from `en.json`, using the earlier design's six names: Getting started, Building an API, Data that lasts, Users and safety, Ready for the real world, Going further. "Lesson M of 17" uses the global order 1–17.
- **Row tags:** track rows show the same status tags as Foundations (Done, Skipped, Next up). There's no "Open to everyone" tag, since every track lesson needs an account.
- **Unknown track slug:** `/learn/track/<unknown>` returns the normal 404.

## Left to the builder

- The layout of the track cards and the "Choose your track" prompt, in the existing style.
- The quiz's visual design.
- The plain titles of the challenge slugs, for the "coming soon" note.
- Exact copy for the new en.json keys, within the rules above.

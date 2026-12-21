# Learn page: course map, folded sections, continue card

**Why:** /learn now holds 10 Foundations lessons plus 39 track lessons in 8 sections. As one flat list, it hides where you are and how much is left. The owner asked to start the design pass here.

**Approved direction (2026-12-21):** a course map at the top, folded sections, a "continue" card, one accent colour for progress, and no error-looking message while the server wakes. The home page and lesson pages are out of scope.

## What the visitor sees

- **Continue card** (signed in, progress loaded, a next lesson exists): "Continue" + the next lesson's title + section name, one click to it. Uses the existing `continueTarget`.
- **Course map** (signed in, track chosen, progress loaded): one row of stages — Foundations, then track sections 1–8. Each stage shows its name, `done/total` and a thin bar filled in the emerald accent. A finished stage gets a check. Each stage is a link to its section on the page (`#foundations`, `#section-N`).
- **Folded sections**: Foundations and each track section are `<details>` blocks. The summary line shows the section name and `done/total`. Only the section that holds the next lesson starts open; when everything is done, none is open; with no progress, Foundations is open. Following a map link opens the target section.
- **Waking note**: when the session can't be checked (API asleep), the note reads "The server is waking up. Your progress will appear in a moment." and the page refreshes itself every 5 s, up to 6 times (same rule as `WakingUp`).
- Signed-out visitors and signed-in users without a track see the page as today (Foundations list + track chooser), with Foundations not folded.

## Rules

- Counts: a lesson counts as finished when completed or skipped (same as `nextUp`).
- Accent is used only for progress (bars, the current stage, the continue card's edge). No new colours.
- No client JS for folding: native `<details>`. Map links open the section with a tiny client script that sets `open` on hash change.
- Works without motion; respects reduced motion; keyboard focus visible on map links and summaries.

## Approaches considered

1. **Native `<details>` + server-rendered map (chosen):** no state library, accessible by default, the page stays a server component.
2. Client accordion with saved open/closed state: remembers choices, but adds client state for little gain.
3. Separate page per section: shortest pages, but loses the one-page overview the map is meant to give.

## Tasks

1. `lib/courseMap.ts`: `stageSummaries(...)` → `{ id, label, done, total }[]` and `openStageId(...)`; unit tests first.
2. `CourseMap`, `ContinueCard`, `FoldedSection` components; `TrackSections` and the Foundations list render inside `FoldedSection`; component tests.
3. `WakingNote` replaces the progress note; string change in `messages/en.json`.
4. Check in the browser (signed out, signed in with a track), run web tests and typecheck.

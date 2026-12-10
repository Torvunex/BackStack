# BackStack: Fixes from the Outside Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the live site claim nothing it doesn't deliver, show who built it and where learners meet, and end each Foundations lesson with real code.

**Architecture:**
- Most of this is copy and small component changes in `apps/web`.
- Search gets a build-time, static `/search-index.json`. It holds the set of words per lesson section, not readable text. The palette fetches it the first time it opens.
- `RealCode` is a client island that toggles Node.js/Python panes, which the server renders inside the MDX.
- One env setting, `NEXT_PUBLIC_DISCORD_URL`, turns every community link on. Unset, they don't render at all.

**Tech Stack:** Next.js 16.5 App Router, React 19.3, Tailwind v4, `next-mdx-remote/rsc`, Vitest in node (`renderToStaticMarkup`).

**Spec:** `docs/superpowers/specs/2026-12-09-review-fixes-design.md`. The visual reference is the mockup `.superpowers/brainstorm/1009-1796413677/content/review-fixes-preview.html` (gitignored). Read it for the look; don't copy its code.

## Global Constraints
- **Branch:** `feat/review-fixes` (already has the spec commit). Web only; the API is untouched.
- **Dependencies:** no new runtime dependency.
- **Copy:** all of it goes in `apps/web/src/messages/en.json` and is used through `t(lang, key)`. Copy written in this plan is exact. No emoji.
- **Course name:** "Foundations" everywhere.
- **Owner's name:** only "Rafi" appears; never a full name or the GitHub account. No GitHub link.
- **Honest copy:** no text describes the tracks, the exam, the Lab or Guides as existing. Mark them "Coming soon" or leave them out.
- **Style:** use the existing tokens, `Tag`, `Button` and `PAGE_NAV`.
- **Motion:** ≤ 0.4 s, and none under `prefers-reduced-motion`.
- **Lesson text and the client:** no readable lesson body text may reach the client outside the lesson page itself. That includes layout data and the search file.
- **Next docs:** before writing Next code, read the relevant guide in `node_modules/next/dist/docs` (`AGENTS.md`).
- **Commands**, from the repo root:
  - tests: `npx vitest run <path>`
  - typecheck: `npm run typecheck -w @backstack/web`
  - build: `npm run build -w @backstack/web`

## Review Focus
1. **Bad Discord setting:** `NEXT_PUBLIC_DISCORD_URL` set to spaces, to `discord.gg/x` (no scheme) or to `javascript:alert(1)`. Treated as unset, with no link rendered (Task 4 test).
2. **Odd search input:** `(`, `.*`, `?!` or only spaces must not throw. Punctuation-only counts as empty and lists the first 8 lessons (Task 3 test).
3. **Search file not loaded, or failed to load:** title and summary search still works, and nothing shows an error (Task 3 test with `docs = null`).
4. **Storage blocked** (private mode throws on `localStorage`): `RealCode` shows Node.js and switching still works for the page view, with no crash (Task 5 test).
5. **A lesson that does have a `videoId`** still shows its player; only the empty box goes (Task 1 test).

---

### Task 1: Honest copy, one name, no empty boxes

**Files:**
- Modify: `apps/web/src/messages/en.json`
- Modify: `apps/web/src/components/VideoPlayer.tsx`
- Modify: `apps/web/src/components/landing/LandingView.tsx` (Lab section around lines 118–140)
- Modify: `apps/web/src/app/learn/page.tsx` (only if it hard-codes the title)
- Test: `apps/web/src/components/lesson.test.tsx`, `apps/web/src/components/landing/landing.test.tsx`, `apps/web/src/components/sidebar/sidebar.test.tsx`

**Interfaces:**
- Produces: `VideoPlayer` returns `null` when `videoId` is missing (the same props as now).

- [ ] **Step 1: Write the failing tests**
  - `VideoPlayer` without `videoId` renders `""`. With `videoId: "abc"` it renders an `<iframe` whose `src` ends in `abc`.
  - The landing markup (signed out) doesn't contain `goes here`, `Lab walkthrough`, `· Node.js or Python` or `then build a real API yourself`. It contains `Coming soon` and `Foundations`.
  - The sidebar contains `Foundations` and `How it works`, and doesn't contain `Basic topics` or `Introduction`.
  - The existing assertions on the old labels are updated, not deleted.
- [ ] **Step 2: Run them and confirm they fail.**
  Run `npx vitest run apps/web/src/components`. Expected: FAIL on the new assertions.
- [ ] **Step 3: Change the copy in `en.json`** (exact values):
  - `nav.basics`: `Foundations`
  - `nav.intro`: `How it works`
  - `home.trust`: `Free · {n} short lessons · about {min} minutes`
  - `home.subtitle`: `Plain-language lessons on servers, APIs, databases and logins. No experience needed.`
  - `home.topic3Body`: `Eleven Foundations lessons explain how the web works. Next come Node.js and Python tracks where you build a real API (coming soon).`
  - `home.topic4Title`: `What you get today`
  - `home.topic4Body`: `Progress saved to your free account, a daily streak, and a quick interview that suggests where to start. Coming soon: the Lab and a final project exam.`
  - `home.labKicker`: `Coming soon`
  - `home.labLead`: `We're building a place to write real endpoints and see which tests pass, and why the others fail. It opens here when it's ready.`
  - `home.lessonsTitle`: `Foundations`
  - `home.lessonsLead`: `{n} short lessons, all free with an account. The first one is open to everyone.`
  - `learn.title`: `Foundations`
  - `learn.banner`: `Every lesson is free with an account. Create one to unlock them all and save your progress.`
  - Delete the keys `home.labVideo` and `video.comingSoon`, and their uses.
- [ ] **Step 4: `VideoPlayer` returns `null` without a `videoId`. In `LandingView`, the Lab section drops its video and placeholder block** (and the `videoId` prop if nothing else uses it). The heading, lead and three feature tiles stay.
- [ ] **Step 5: Run the tests and the typecheck.**
  Run `npx vitest run apps/web/src` and `npm run typecheck -w @backstack/web`. Expected: PASS.
- [ ] **Step 6: Commit** with the message `fix(web): honest landing copy, one course name, no empty video boxes`.

### Task 2: Lesson rows and the hero code window

**Files:**
- Modify: `apps/web/src/components/course/LessonRow.tsx`, `apps/web/src/components/landing/TypingCode.tsx` (the `<pre>` at line 78), `en.json`
- Test: `apps/web/src/components/course/course.test.tsx`, `apps/web/src/components/landing/landing.test.tsx`

- [ ] **Step 1: Write the failing tests**
  - A `LessonRow` with `state: "done"` contains `Review`. With `"todo"` and `"next"` it contains `Start`. No row contains `See more`.
  - The row's `<a>` wraps the title, the summary and the minutes: assert the markup has one `<a` per row and the summary text sits inside it.
  - The `TypingCode` markup's `<pre>` class contains `whitespace-pre-wrap` and doesn't contain `overflow-x-auto` or `whitespace-pre ` (with the trailing space).
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Implement.**
  - **Copy:** add `learn.start`: `Start` and `learn.review`: `Review`, and delete `learn.seeMore`.
  - **Rows:** the trailing text uses `state === "done" ? learn.review : learn.start`. Add a hover background to the whole row (`group-hover`/`hover:bg-surface-2`, rounded, with a small inline padding so the background doesn't touch the text). Focus stays visible on the whole row.
  - **Hero `<pre>`:** use `whitespace-pre-wrap break-words` (or `[overflow-wrap:anywhere]`), and keep the min-height and the font sizes. The typing timer and its logic are unchanged.
- [ ] **Step 4: Run the tests and the typecheck.** Expected: PASS.
- [ ] **Step 5: Commit** with the message `fix(web): Start/Review row links and a code window that wraps`.

### Task 3: Search inside lessons

**Files:**
- Create: `apps/web/src/lib/searchIndex.ts`, `apps/web/src/app/search-index.json/route.ts`
- Modify: `apps/web/src/lib/search.ts`, `apps/web/src/components/shell/SearchPalette.tsx`, `en.json`
- Test: `apps/web/src/lib/search.test.ts`, `apps/web/src/lib/searchIndex.test.ts`

**Interfaces:**
- Produces, in `searchIndex.ts`:
  - `toWords(text: string): string[]`: unique, lowercased, sorted tokens of 2 or more characters. It drops JSX/HTML tags, the backticks of code fences and markdown punctuation, and keeps the words inside code.
  - `type SearchDoc = { slug: string; sections: { heading: string; words: string[] }[] }`. The text before the first `##` counts as a section with heading `""`.
  - `buildSearchIndex(lessons: { meta: LessonMeta; source: string }[]): SearchDoc[]`
- Produces, in `search.ts`:
  - `type SearchHit = SearchItem & { section?: string }`
  - `searchLessons(items: SearchItem[], query: string, docs?: SearchDoc[] | null, limit = 8): SearchHit[]`
  - A query matches when **every** query word (from `toWords(query)`) is a prefix of some word in the title, the summary, or one section. Hits on the title or summary come first in course order, then section-only hits in course order, with `section` set to the first matching heading.
  - If `toWords(query)` is empty, it returns the first `limit` items.
- Route: `GET /search-index.json` returns `SearchDoc[]` for all Foundations lessons, with `export const dynamic = "force-static"`. It uses `listLessons()` + `getLesson(slug, "en")`.

- [ ] **Step 1: Write the failing tests**
  - `toWords("<RealCode>Set a **Cookie** `res.cookie()`</RealCode>")` gives `["cookie","res","set"]`.
  - `buildSearchIndex` on the repository content: the section words contain no space, and the doc for `08-authentication-and-sessions` has a section with heading `Making cookies safer` (or another heading whose words include `cookie`).
  - `searchLessons(items, "cookie", docs)` includes `08-authentication-and-sessions` with a `section` set, and includes `04-status-codes-and-headers`.
  - `searchLessons(items, "cookie", null)` doesn't throw, and none of its hits has a `section`. With no search file, only titles and summaries are searched.
  - `searchLessons(items, "(", docs)`, `".*"`, `"?!"` and `"   "` don't throw, and each returns the first 8 items.
  - `searchLessons(items, "http", docs)` lists title matches before section-only matches.
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Implement `searchIndex.ts`, the route and the new `searchLessons`.** Plain string operations only: no RegExp built from the query.
- [ ] **Step 4: Fetch the file in `SearchPalette`.**
  - On the first open, it fetches `/search-index.json` once and keeps it in state. A failed fetch leaves `docs` as `null`, silently.
  - Each result shows its summary, or `t(lang, "search.in", { section })` when it matched by section.
  - Add the copy `search.in`: `in: {section}`.
  - Keyboard, Escape, focus and the empty state work as now.
- [ ] **Step 5: Run the tests, the typecheck and the build.** The build log must list `/search-index.json` as static (○).
- [ ] **Step 6: Commit** with the message `feat(web): search inside lesson text without publishing it`.

### Task 4: Community link and "Built by Rafi"

**Files:**
- Create: `apps/web/src/lib/community.ts`, `apps/web/src/components/community/CommunityLink.tsx`, `apps/web/src/components/landing/BuiltBy.tsx`
- Modify:
  - `apps/web/src/components/sidebar/Sidebar.tsx` (above the account corner)
  - `LandingView.tsx` (the "Built by" section just before the footer, and the footer text)
  - `apps/web/src/app/learn/[slug]/page.tsx` (after the complete/next row)
  - `apps/web/.env.example`, if present (add `NEXT_PUBLIC_DISCORD_URL=`)
  - `docs/deploy.md` (one line under the web env vars)
  - `en.json`
- Test: `apps/web/src/lib/community.test.ts`, `apps/web/src/components/landing/landing.test.tsx`, `sidebar.test.tsx`, `lesson.test.tsx`

**Interfaces:**
- Produces:
  - `parseCommunityUrl(raw: string | undefined): string | null`. It returns the trimmed value only if it parses as a URL with protocol `https:`; otherwise `null`.
  - `communityUrl(): string | null`, which applies `parseCommunityUrl` to `process.env.NEXT_PUBLIC_DISCORD_URL`.
  - `CommunityLink({ lang, url, variant }: { lang: Lang; url: string | null; variant: "sidebar" | "inline" | "lesson" })`. It renders `null` when `url` is null. Otherwise it renders `<a href={url} target="_blank" rel="noopener noreferrer">`.
  - `BuiltBy({ lang, community }: { lang: Lang; community: string | null })`.
  - Server parents call `communityUrl()` and pass the value down. Components never read env themselves.

- [ ] **Step 1: Write the failing tests**
  - `parseCommunityUrl`:
    - `undefined`, `""`, `"  "`, `"discord.gg/x"`, `"javascript:alert(1)"` and `"http://discord.gg/x"` all give `null`
    - `" https://discord.gg/abc "` gives `"https://discord.gg/abc"`
  - With `url: null`:
    - the sidebar, the landing page and a lesson page contain no `community` or `Discord` text
    - the landing page still contains `Built by Rafi, a CS student at CUET.`
  - With `url: "https://discord.gg/abc"`:
    - each of the three places contains `href="https://discord.gg/abc"` and `rel="noopener noreferrer"`
    - the lesson page shows `Stuck or curious? Ask in the community.`
  - Landing markup never contains `github` (case-insensitive).
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Add the copy:**
  - `community.join`: `Join the community`
  - `community.ask`: `Stuck or curious? Ask in the community.`
  - `community.discord`: `Join the community on Discord`
  - `about.title`: `Built by Rafi, a CS student at CUET.`
  - `about.why`: `I'm building the backend course I wished I had.`
  - `home.footer`: `Built by Rafi, a CS student at CUET`
- [ ] **Step 4: Implement the components and wire them into the three places.**
  - `BuiltBy` matches the mockup: a round "R" initial, the title, the why line, and the Discord link only when it's set.
  - `docs/deploy.md`: under the web env table, add `NEXT_PUBLIC_DISCORD_URL` (optional; https invite link; unset hides every community link; build-time, so redeploy after changing it).
- [ ] **Step 5: Run the tests and the typecheck.** Expected: PASS.
- [ ] **Step 6: Commit** with the message `feat(web): Built by Rafi and an optional community link`.

### Task 5: "In real code" component, lessons 01–05

**Files:**
- Create: `apps/web/src/components/lesson/RealCode.tsx` (client), `apps/web/src/components/lesson/Code.tsx` (server), `apps/web/src/lib/codeLang.ts`
- Modify:
  - `apps/web/src/app/learn/[slug]/page.tsx` (pass `components={{ RealCode, Code }}` to `MDXRemote`)
  - `apps/web/src/lib/content.test.ts` (the MDX compile test must still pass with the components)
  - `content/foundation/01…05/en.mdx`
  - `en.json`
- Test: `apps/web/src/components/lesson.test.tsx`, `apps/web/src/lib/codeLang.test.ts`, `apps/web/src/lib/content.test.ts`

**Interfaces:**
- Produces:
  - `type CodeLang = "node" | "python"`
  - `readCodeLang(storage: Pick<Storage,"getItem"> | null): CodeLang`: `"node"` unless the stored value is `"python"`. A throwing storage gives `"node"`.
  - `writeCodeLang(storage, lang): void`: never throws.
  - Storage key: `bs_code_lang`.
  - `Code({ node, python, children })`: renders `<div data-lang="node|python">{children}</div>`. Exactly one of the two booleans is set.
  - `RealCode({ children })`:
    - a client wrapper `<div data-code-lang={lang}>` with two buttons, `Node.js` and `Python` (`aria-pressed`)
    - CSS hides the pane whose `data-lang` doesn't match
    - `useSyncExternalStore` with a server snapshot of `"node"`, subscribed to the `storage` event plus a same-tab custom event, so every box on the page switches together
- MDX shape that every lesson 01–10 ends with, just before `## Check yourself`:
  ````mdx
  ## In real code

  One or two sentences: what this shows and what to notice.

  <RealCode>
  <Code node>
  ```js
  …5–20 lines…
  ```
  </Code>
  <Code python>
  ```python
  …5–20 lines…
  ```
  </Code>
  </RealCode>
  ````

- [ ] **Step 1: Write the failing tests**
  - **`codeLang`:**
    - `readCodeLang(null)` gives `"node"`
    - storage holding `"python"` gives `"python"`
    - storage holding `"ruby"` gives `"node"`
    - storage whose `getItem` throws gives `"node"`
    - `writeCodeLang` with a throwing `setItem` doesn't throw
  - **`RealCode`:** the static markup has `data-code-lang="node"`, two buttons with `aria-pressed="true"` on Node.js, and both panes in the markup.
  - **Content test** for lessons `01`–`10`, which runs over all ten and so fails for 06–10 until Task 6. Mark those five `it.todo` here and switch them on in Task 6. Each lesson must:
    - contain `## In real code` before `## Check yourself`
    - contain exactly one `<RealCode>` holding exactly one `<Code node>` (with a ```` ```js ```` or ```` ```ts ```` fence) and one `<Code python>` (with a ```` ```python ```` fence)
    - have each fence between 5 and 20 lines
  - Lesson 00 is exempt.
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Implement `codeLang.ts`, `Code`, `RealCode` and the `MDXRemote` components map.** Add the copy `code.node`: `Node.js`, `code.python`: `Python` and `code.choose`: `Show the code in`, the last as the buttons' group label. Change `learn.subtitle` to `How the web and backends work. Each lesson ends with a short look at real code.`
- [ ] **Step 4: Write "In real code" for lessons 01–05** using the spec's pairings:
  - 01: resolving a domain name (`node:dns/promises` `lookup` / `socket.getaddrinfo`)
  - 02: a tiny server and a client calling it (`node:http` + `fetch` / `http.server` + `urllib.request`)
  - 03: a route that reads a request and sends a response (Express / FastAPI, the books example)
  - 04: returning 404 and 201 with a `Location` header
  - 05: the CRUD routes for books

  Examples use real APIs, reuse the lesson's own example data (Pather Panchali, Lajja), and never build SQL from strings, store plain passwords or put secrets in code. Each lesson must still read fine for someone who skips the box.
- [ ] **Step 5: Run the tests (01–05 green, 06–10 todo) and the typecheck.**
- [ ] **Step 6: Commit** with the message `feat(content): In real code for lessons 01-05 with a Node.js/Python switch`.

### Task 6: "In real code", lessons 06–10

**Files:** modify `content/foundation/06…10/en.mdx` and `apps/web/src/lib/content.test.ts` (turn the five `it.todo` into real tests).

**Interfaces:** consumes Task 5's MDX shape and its content test.

- [ ] **Step 1: Switch the 06–10 content tests on and confirm they fail.**
- [ ] **Step 2: Write the five boxes.**
  - 06: parsing and sending JSON (`JSON.parse`/`res.json` / `json.loads`/FastAPI return)
  - 07: a parameterised SQL query (`pg` `pool.query("… WHERE id = $1", [id])` / `psycopg` `cur.execute("… WHERE id = %s", (id,))`)
  - 08: hashing a password and setting an HttpOnly cookie (`argon2` / `argon2-cffi`, with `HttpOnly; Secure; SameSite=Lax`)
  - 09: a `Cache-Control` header or a tiny in-memory cache with an expiry
  - 10: reading `PORT` and `DATABASE_URL` from the environment with a safe default port and a clear error when `DATABASE_URL` is missing

  The same rules as Task 5 apply.
- [ ] **Step 3: Run `npx vitest run apps/web/src/lib/content.test.ts`.** Expected: PASS.
- [ ] **Step 4: Commit** with the message `feat(content): In real code for lessons 06-10`.

### Task 7: A real lesson 00

**Files:**
- Modify: `content/foundation/00-welcome/en.mdx`
- Modify: `apps/web/src/app/learn/[slug]/page.tsx`: add `CommunityNote` to the components map
- Create: `apps/web/src/components/community/CommunityNote.tsx`, a server component that renders `null` without a community URL and otherwise a one-line paragraph with `CommunityLink`
- Test: `apps/web/src/lib/content.test.ts`, `lesson.test.tsx`

**Interfaces:** consumes `communityUrl()` and `CommunityLink` (Task 4).

- [ ] **Step 1: Write the failing tests**
  - The body of `00-welcome` has between 350 and 650 words.
  - It contains the headings `## What you'll learn`, `## How a lesson works`, `## What comes next` and `## Check yourself`, plus `<CommunityNote />`.
  - `estimatedMinutes` is 3 or 4.
  - `CommunityNote` with no URL renders `""`.
- [ ] **Step 2: Run them and confirm they fail.**
- [ ] **Step 3: Rewrite lesson 00.** Cover:
  - what a backend is (keep the current two sentences' idea)
  - **What you'll learn:** the ten Foundations lessons in three or four plain groups
  - **How a lesson works:** read, the "In real code" box, Check yourself, Mark as complete, skip what you know
  - **What comes next:** the Node.js and Python tracks, labelled "coming soon"
  - `<CommunityNote />` for help
  - a short **Check yourself** with two questions and answers, in the same format as the other lessons

  Same voice as lesson 03: short paragraphs, no jargon left unexplained.
- [ ] **Step 4: Run the tests and the typecheck.** Expected: PASS.
- [ ] **Step 5: Commit** with the message `content(foundation): a real welcome lesson`.

### Task 8: Full check

**Files:** none new, unless a fix is needed.

- [ ] **Step 1: Run the whole suite, the typecheck and the build.** All pass, and `/search-index.json` is static.
- [ ] **Step 2: Check in the browser** against the dev servers (api on 4000, web on 3000), at 1280 px and 375 px, in both themes:
  - **Landing page:**
    - no placeholder text
    - the "Coming soon" labels are present
    - the code window never scrolls sideways at 320–1280 px, and the typing still runs
    - "Built by Rafi" shows
  - **`/learn`:**
    - the title is "Foundations"
    - hovering lights up the whole row
    - "Start →" / "Review →"
  - **A lesson:**
    - no video box
    - "In real code" switches language, and the choice holds on the next lesson and after a reload
  - **Search:** "cookie" lists the authentication lesson with "in: …", and "(" doesn't break.
  - **Community, unset:** no community link anywhere.
  - **Community, set:** start the web app with `NEXT_PUBLIC_DISCORD_URL=https://discord.gg/test`. Links appear in the sidebar, the "Built by" section, the landing footer area, the lesson end and lesson 00, and open in a new tab.
- [ ] **Step 3:** Fix anything found, commit, and record what couldn't be checked (for example, reduced motion).

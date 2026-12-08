# Fixes from the outside review: design

Date: 2026-12-09. Status: draft for the owner's approval.

## Intent and why

An outside reviewer used the live site (https://back-stack.vercel.app) as a learner. They praised the lesson writing, the local examples and the course order. They also listed problems that make a visitor lose trust:
- developer placeholder text is live
- empty video boxes appear on every lesson
- the landing page promises features that don't exist yet
- lesson 00 is thin
- search misses words that appear inside lessons
- names are inconsistent
- the pricing message is unclear
- the hero code window overflows
- "See more" is weak wording
- nobody visible is behind the site, and there is no community

The goal of this update is that **nothing on the site claims more than it delivers, and a visitor can see who made it and where to talk to other learners**. The owner also wants the Foundations lessons to stand out by ending each one with a short piece of **real code** that shows the idea in practice.

Who it's for: beginners of any age, many in Bangladesh, deciding whether to trust BackStack with their time.

## Goals

1. **No placeholders or empty boxes.**
   - Remove the "A short film of the real Lab interface goes here…" text and the "Lab walkthrough · coming soon" box.
   - A lesson with no `videoId` shows **no video area at all**. The dashed "Video coming soon" box is removed.
2. **Honest promises.** No sentence describes an unbuilt feature as if it exists. Built today:
   - saved progress
   - the daily streak (shown in the signed-in account menu)
   - skip mode
   - the welcome interview

   Not built:
   - Node.js / Python tracks (lessons are written, pages are not)
   - the final project exam
   - the Lab
   - Guides

   Each unbuilt thing is either dropped from the copy or explicitly labelled **"Coming soon"**. This applies to:
   - `home.trust`
   - `home.subtitle`
   - `home.topic3Body`
   - `home.topic4Body`
   - the Lab section (`home.labKicker`, `home.labTitle`, `home.labLead`, `home.feat1-3`)
   - `learn.subtitle`
3. **One name.**
   - The course is **"Foundations"** everywhere: the sidebar item (was "Basic topics"), the `/learn` title (was "Foundation course"), the landing section title (was "The foundation course") and the account menu (already "Foundations").
   - The sidebar's "Introduction" item, which links to `/#intro`, is renamed **"How it works"**.
4. **Clear pricing.** Everything on BackStack today is free. Every lesson is free with a free account, and lesson 00 is open to everyone without one.
   - The landing hero line, `home.lessonsLead` and the `/learn` banner say exactly that and never contradict each other.
   - No mention of paid plans (none exist).
5. **Hero code window fits.**
   - No horizontal scrollbar and no clipped text at any width from 320px up, in both themes.
   - Long lines wrap with a hanging indent, or the font steps down on narrow screens. That choice is the builder's.
   - The typing animation keeps working.
6. **Lesson rows.**
   - The whole row is one link: title, summary, tags and minutes. Clicking anywhere on it opens the lesson, or the sign-in page for signed-out visitors, as now via `lessonLink`.
   - The trailing text becomes **"Start →"**, or **"Review →"** for a completed lesson.
   - Keyboard focus shows on the whole row.
   - It still works the same in skip mode, where rows are checkboxes, not links.
7. **A real lesson 00** ("Welcome to BackStack"). Rewrite `content/foundation/00-welcome/en.mdx` so its 3-minute estimate is honest. It covers:
   - what a backend is
   - what you'll learn in Foundations (one line per lesson group)
   - how a lesson works (read, check yourself, mark complete, skip what you know)
   - what comes next (Node.js / Python tracks, coming soon)
   - where to get help (the community, when its link is set)

   Same voice as the other lessons: plain words, short paragraphs, a "Check yourself" section.
8. **Search looks inside lessons.**
   - Typing "cookie" finds the authentication lesson.
   - The palette searches lesson **title, summary and full body text**, including the code examples.
   - Each result shows a short snippet around the first match.
   - Results stay in course order, title matches first.
9. **"Built by Rafi."**
   - Add a small section on the landing page (near the end, before the lesson list or footer) and a line in the landing footer: **"Built by Rafi, a CS student at CUET."**
   - Add one short line on why: "I'm building the backend course I wished I had."
   - No GitHub link for now (owner decided: the account name would reveal more than "Rafi"). The only link is the community link (when set).
10. **Community (Discord).** The owner will create a Discord server and send the invite link.
    - The site reads it from one setting, `NEXT_PUBLIC_DISCORD_URL`.
    - When the setting is unset, every community link and mention is hidden, with no dead links and no "coming soon".
    - When set, a "Join the community" link appears in:
      - the sidebar (above the account area)
      - the "Built by" section
      - the landing footer
      - the end of every lesson ("Stuck or curious? Ask in the community.")
11. **"In real code" at the end of Foundations lessons 01–10.**
    - Each of these lessons ends with a short section titled **"In real code"**: 5–20 lines that show the lesson's idea in a working backend, with one or two sentences saying what to notice.
    - Each example comes in **Node.js** and **Python**, switchable with a small tab control (Node.js first).
    - The chosen language is remembered across lessons on that device.
    - The examples must be correct and runnable in spirit (real library names and calls), and use the course's existing examples where they fit (books, notes, users).
    - Suggested pairing:

      | Lesson | Example |
      |---|---|
      | 01 internet | resolving a domain name |
      | 02 client/server | a tiny server and a client calling it |
      | 03 HTTP | a route that reads a request and sends a response |
      | 04 status codes | returning 404 and 201 with a header |
      | 05 REST | the CRUD routes for books |
      | 06 JSON | parsing and sending JSON |
      | 07 databases | a parameterised SQL query |
      | 08 auth | hashing a password and setting an HttpOnly cookie |
      | 09 caching | a Cache-Control header or a tiny in-memory cache |
      | 10 deploying | reading PORT and DATABASE_URL from the environment |

    - The `/learn` subtitle changes from "with no code required" to something like "How the web and backends work. Each lesson ends with a short look at real code."
    - The boxes are a bonus. Every lesson must still make sense to someone who skips them.

## Non-goals

- Building the Node.js / Python track pages. That's the next project, already designed in `2026-12-05-language-tracks-design.md`. When it ships, the "coming soon" copy for tracks is switched back.
- The Lab, the code checker and the final exam (Plan 2).
- Lesson videos, and choosing a video host.
- An on-site forum or lesson comments.
- Paid plans or a paywall.
- Bengali.

## Anti-goals (a failure even if it works)

- Any visible text that reads like a note to the developer.
- A link that goes nowhere, such as a Discord link with no URL.
- Copy that still implies an unbuilt feature exists.
- "In real code" examples that are wrong, use made-up APIs, or would teach a bad habit (string-built SQL, plain-text passwords, secrets in code).
- Search that ships every lesson's full text in every page's JavaScript.
- Revealing the owner's full name anywhere. Only "Rafi" is used.

## Constraints

- **Stack:** Next.js 16.5 App Router, React 19.3, Tailwind v4.
- **Content:** MDX in `content/foundation/<slug>/en.mdx`, rendered with `next-mdx-remote/rsc`.
- **Copy and tests:** English-only copy in `apps/web/src/messages/en.json`. Tests use Vitest in node with `renderToStaticMarkup`.
- **Search** lives in `apps/web/src/lib/search.ts` and `components/shell/SearchPalette.tsx`.
- **Existing behaviour stays:**
  - the lesson access gate, skip mode and the sidebar collapse and drawer
  - reduced-motion handling, light and dark themes, and the 768px breakpoint
- **Running cost:** nothing new; no paid services.
- **Deploy:** the API is untouched, so there's no migration. A web-only deploy: merging to `main` deploys Vercel.

## Approaches

**For the update as a whole** (owner picked A):
- **A. One batch now, track pages next.** Everything above in one update, one review and one deploy. Then the track pages as their own project.
- B. Two smaller updates (text first, then search, lesson 00 and "Built by"). The misleading lines come down a few hours sooner, but it costs two reviews and two deploys.
- C. Build the track pages first. The promise becomes true, but the placeholder and misleading copy stay live for days.

**For the community** (owner picked Discord): a Discord server linked from the site. Considered and not chosen: a Facebook group (code is awkward to share) and an on-site forum (a big build, and it looks empty while the site is new).

**For "built by"** (owner decided): first name plus school, "Rafi, a CS student at CUET". Rafi is the owner's nickname.

**For search (my call):** a separate static search file that the palette fetches the first time it opens, then keeps in memory. This gives true full-text search without adding to every page's JavaScript.

The lesson text is gated: only `00-welcome` is open without an account (`FREE_LESSONS` in `lib/access.ts`). So the public file must not contain readable lesson text. Instead:
- For each lesson, and for each `##` section within it, the file stores the **set of distinct lowercased words**, taken from prose and code with MDX/JSX markup stripped.
- It also stores the section heading.
- A query matches if each of its words is a prefix of some word in a section. The result shows the lesson title plus **"in: <section heading>"** as its snippet.
- Nobody can read a lesson from the file, but "cookie" still finds the authentication lesson.

It's generated at build time by a Next route handler with `dynamic = "force-static"` that reads the MDX, e.g. `app/search-index.json/route.ts`. Nothing is committed, so it can't go stale. Signed-out visitors still go to sign in when they pick a gated result, as now.

Rejected:
- hand-picked keywords per lesson (misses words the writer didn't think of, needs upkeep)
- a server search endpoint (latency and moving parts for 11 short lessons)
- shipping full text (would publish gated lessons)

The file contains the Foundations lessons only. Track lessons join when their pages exist.

**For "In real code" (my call):** an MDX component pair, `<RealCode>` wrapping `<Code node>` and `<Code python>`. This matches the `<Code node>` / `<Code python>` format the language-tracks design already specifies for track lessons, so the track pages can reuse it.

## Decided by the owner

- Fix everything in one batch (approach A); track pages are the next project.
- Community on Discord; the owner creates it and supplies the invite link.
- "Built by Rafi, a CS student at CUET." Real first name (nickname), not the full name.
- No GitHub link for now.
- Foundations lessons end with practical code ("In real code", option 2 of 3).

## My calls (owner can override)

- **Names:** the course name is "Foundations"; the sidebar's "Introduction" becomes "How it works".
- **Row text:** "Start →" / "Review →".
- **Video area:** hidden entirely when there's no video.
- **"In real code":** Node.js and Python tabs, Node.js first, choice remembered per device.
- **Search:** full-text search via a lazily fetched search file.
- **Community:** links hidden until `NEXT_PUBLIC_DISCORD_URL` is set.
- **The "why" line:** "I'm building the backend course I wished I had."

## Left to the builder

- Exact wording of the rewritten copy, within the rules above.
- How the hero code window fits (wrapping or a smaller font).
- The snippet length in search results.
- The visual design of the "Built by" section and the code tabs, in the existing style (tokens, `Tag`, `Button`).
- Where `RealCode`'s remembered choice is stored (localStorage key name).

## Settled after the builder check

- **The sidebar's Guides and Lab** already show "Soon" and aren't links, which is honest, so they stay as they are.
- **Tests** that assert the old labels ("Basic topics", "Introduction", "Foundation course", "See more") are updated to the new ones.
- **The pricing copy matches the gate as built:** only `00-welcome` is open without an account (`FREE_LESSONS`). No change to the gate.
- **`RealCode` first render:** the server and the first client render always show Node.js. After hydration it switches to the remembered choice (`useSyncExternalStore` with a Node.js server snapshot). A one-frame switch for Python fans is acceptable. With JavaScript off, readers see Node.js.

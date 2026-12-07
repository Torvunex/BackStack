# Landing page and site shell redesign: design

Date: 2026-12-07. Branch: `feat/landing-redesign` (based on `feat/no-xp`, which already
has the English-only and no-XP changes).

## Intent and why

The owner sketched their own structure for the site: a top bar, a calm left sidebar
of section headlines, and a landing page that explains BackStack and shows off the
coming Lab. A clickable draft was built from the sketch and approved after three
rounds of feedback:
`.superpowers/brainstorm/1009-1796413677/content/landing-draft.html` (not committed;
gitignored). This project turns that draft into the real site.

The owner's own words that shaped it:

- Theme: one circle button, moon in dark and sun in light; "after pressing it should
  just switch, no need to show options like dark/light".
- Hero code: "white when the background is black, black when the background is
  white"; topics are basic backend work: authentication, passwords, a database
  connection, an endpoint.
- Lessons: title, one-line summary, "See more". "No need to use boxes."
- Sidebar (after the second draft): "just put up some headlines"; the account
  option sits at the bottom left "including all the features".
- XP felt childish and was removed; the draft and this project use no XP anywhere.

## Goals

### S1. Top bar (every page, full width, sticky)

Left to right:

1. **Hamburger.** Desktop (≥ 768 px): hides or shows the sidebar. Phone: opens the
   drawer (S2). On phones it turns into an ✕ while the drawer is open.
2. **Logo mark + "BackStack"**, linking to `/`.
3. **Search button**: magnifier, "Search lessons…" (text hidden on phones), and a
   "Ctrl K" chip (shows "⌘ K" on macOS). Opens the search palette (S4).
4. **Theme button** on the far right (S5).

It replaces the phone-only header now in `MobileNav.tsx` and the logo and collapse
button at the top of `Sidebar.tsx`.

### S2. Sidebar: headlines only

Under the top bar, on the left, sticky, full remaining height.

- **Links, each with a thin line icon:**
  - Home (`/`)
  - Basic topics (`/learn`)
  - Introduction (`/#intro`)
  - Guides: "Soon" tag, no link (see My calls)
  - Lab: "Soon" tag, no link

  The current page gets the existing thin emerald bar. Nothing else goes in the
  sidebar body: no lesson list, no progress block, no theme switch.
- **Bottom left, signed in:** the avatar button (initial, name, email). It opens the
  account menu (S3).
- **Bottom left, signed out:** "Sign up free" (primary) and "Sign in" (quiet). Both keep
  the current page as `next`, as `AuthButtons` already does.
- **Unknown session** (API asleep): neither block, as today.
- **Desktop hide:** the hamburger slides the sidebar fully away. The column narrows
  to 0, the sidebar fades and drifts left, and the page widens. The choice is still
  remembered in the `bs_sidebar` cookie so the server renders it without a flash.
  This replaces the 60 px icon rail.
- **Phone (< 768 px):** the sidebar is a drawer. It slides in from the left with a soft
  shadow, the page dims behind it, and the links fade in one after another. The
  scrim, Escape, a link click and a route change close it. Keep the existing
  `MobileNav` behaviour: focus trap, focus returns to the hamburger, and it closes when
  the window grows past the breakpoint.
- **Motion:** one curve for both, about 0.4 s, `cubic-bezier(.32,.72,0,1)`. With reduced
  motion it opens and closes instantly.

### S3. Account menu (opens upward from the avatar)

In order:

1. **Progress:** "Foundations · n of 11", a thin emerald bar, "n-day streak". It is
   left out when progress or lessons could not be loaded, as the sidebar's
   `ProgressBlock` does today.
2. **Continue: <next lesson>**: the first lesson neither completed nor skipped
   (`nextUp`). Hidden when all are done.
3. Profile (`/profile`)
4. Change password (`/profile#password`)
5. Redo the interview (`/welcome?redo=1`)
6. Sign out (after a divider)

Keep the existing `AccountMenu` keyboard behaviour: arrow keys, Home and End,
Escape, Tab, and closing on an outside click. The progress part is plain text, not
a menu item.

### S4. Search palette

- Opened by the top-bar button, Ctrl K or ⌘ K. Closed by Escape or a click outside.
- Searches the lessons' titles and summaries, case-insensitively, in the browser.
  The lesson list is sent with the layout, so no extra request is needed. Today the
  root layout only loads lessons when signed in. It must now load them
  (`listLessonsOrEmpty`) for every visitor. Only titles, summaries and slugs reach the
  client, never lesson bodies.
- Up and Down move the selection, Enter opens it, and the first result is selected.
  It shows at most 8 results, and "No results" when nothing matches.
- A signed-out visitor choosing a locked lesson goes to sign-in with `next`, exactly
  like `/learn` does (`isFree`, `loginHref`).
- Accessible as a dialog with a labelled input and a listbox. Focus returns to the
  button that opened it.

### S5. Theme button

- **One button, two looks:** a moon while the page is dark and a sun while it is
  light. A click switches to the other theme straight away; there are no options to
  pick from.
- **First visit:** with no cookie, the theme stays `system` (follows the device). The
  icon shows the theme actually in effect, so render both icons and pick one with CSS
  from `data-theme` and `prefers-color-scheme`. The first click stores an explicit
  `light` or `dark`.
- **Saving:** through the existing `savePrefs`, so the cookie is set and the signed-in
  user's choice is saved best-effort.
- The `ThemeSwitch` segmented Light / Dark / Auto control is removed. The API and DB
  keep accepting `system`, so nothing changes there.

### S6. Landing page (`/`, replaces `app/page.tsx`)

**Hero**

- **Trust line:** a small pill reading "Free · 11 short lessons · about 80 minutes ·
  Node.js or Python". The lesson count and minutes come from the content (`lessons.length`,
  `courseMinutes`, `roundedMinutes`), not hard-coded.
- **Headline:** "Learn how the backend really works."
- **Sub-headline:** "Plain-language lessons on servers, APIs, databases and logins, then
  build a real API yourself. No experience needed."
- **Primary button**, one job:
  - Signed out: "Get started, it's free" → `/register?next=/learn`.
  - Signed in: "Continue: <next lesson>" → that lesson. When everything is done:
    "Review the course" → `/learn`.
  - Unknown session: "Start learning" → `/learn`.
- **Second button:** "How it works" → `#intro`.
- **Note under the buttons:**
  - Signed out: "No card, no ads. Your progress is saved to your free account."
  - Signed in: "Welcome back, <name>. You're n of 11 lessons in."
- **Typing code window**, beside the text on desktop and under it on phones:
  - A window bar with tabs: Login, Password, Database, Endpoint.
  - It cycles four short snippets: `auth/login.ts`, `auth/password.ts`, `db/index.ts`,
    `routes/notes.ts`. Each types out, pauses, then moves to the next.
  - The code is plain text in the theme's foreground colour: white on dark, black on
    light, as the owner asked. No syntax colours.
  - Reduced motion shows the first snippet in full, with no typing.
  - The file name in the window bar is hidden on phones so the tabs fit.
  - The snippets are decorative: hidden from screen readers (`aria-hidden`), with one
    visually hidden sentence describing them.
- **Scroll cue:** a small arrow plus "Scroll" → `#intro`.

**Introduction (`#intro`)**

- **Kicker and heading:** "Introduction" over "Everything a beginner needs, in order.",
  with one line under it.
- **Four numbered topics, listed in order:**
  - How to get started
  - About us
  - How it works
  - What you get: saved progress, a daily streak, a final project exam, and soon a lab.
    No XP.
- **"Curious? Start anywhere."** Under that heading, links shaped like pills. Each
  has a small label naming the lesson it opens. They are real links: signed-out
  visitors clicking a locked lesson go to sign-in.

  | Text | Lesson |
  |---|---|
  | Why passwords are never stored | 08-authentication-and-sessions |
  | What a 404 really means | 04-status-codes-and-headers |
  | How "remember me" works | 08-authentication-and-sessions |
  | Why the second visit is faster | 09-caching-basics |
  | What an API really is | 05-rest-apis |
  | How a server sleeps and wakes | 10-deploying-a-backend |
  | What JSON looks like | 06-json |
  | What happens when you type a web address | 01-how-the-internet-works |

**Top facilities (`#lab`)**

- **Heading:** "The Lab: write code, get it checked instantly."
- **Video area:** a 16:9 area with a play mark and the caption "Lab walkthrough · coming
  soon". The film doesn't exist yet. The component takes an optional video id (as
  `VideoPlayer` does) so the film can be dropped in later without a redesign.
- **Three features:** Real challenges, Instant feedback, Node.js or Python.

**All lessons (`#lessons`)**

- The same no-box list as S7, built from the content.
- Heading: "The foundation course", with the line "Eleven short lessons. The first one
  is free to read without an account." The number comes from the content.

**Footer:** "© BackStack" and "Built for learners everywhere".

**Motion:**
- Sections fade up as they scroll into view, using IntersectionObserver and no
  library.
- Reduced motion shows everything at once.
- Everything renders on the server. Only the typing window, the scroll fade-in and the
  palette need client code.

### S7. Lessons page (`/learn`): no boxes

Each row is a plain line with a thin divider between rows. There is no card border
or background.

- **Row contents:**
  - the two-digit number (00–10)
  - the title, in bold
  - the one-line summary
  - "See more →" on the right
- **What stays the same:** the minutes, the status tags (Done, Skipped, Next up, Free
  preview), the done check in the number, and the skip mode.
- **Whole row clickable:** the row is one link, so "See more" is a visual cue.
- **Hover:** on hover, the title turns the accent colour and the arrow moves 2 px.
- **Locked lessons:** the link rules are unchanged, so signed-out visitors clicking a
  locked lesson go to sign-in.
- **Everything else is unchanged:** the page's banners, its progress line and the
  "skip what you know" link.

## Non-goals

- Writing the guides themselves, or building the Lab or its video.
- Any API or database change. `users.xp` and `users.language` stay unused, so no
  migration is needed.
- Lesson pages, auth pages, `/welcome` and `/profile` beyond what the new shell
  changes around them. The one small exception: `/profile` gets an `id="password"`
  anchor on its change-password section.
- Bangla or any other language.
- Server-side or full-text search.

## Anti-goals (failure even if it "works")

- **A busy sidebar again:** anything beyond the headlines and the account corner.
- **Visual noise:** gamified touches (XP, points, badges), emoji, or colour beyond
  neutral greys plus the one emerald. Errors may use red (an earlier owner ruling).
- **Slow on a cheap Android phone:**
  - no animation library
  - no syntax-highlighting library
  - the typing effect must not re-render the whole page each tick
- **Motion that ignores** the reduce-motion setting.
- **Locked lesson content** reaching signed-out visitors through search or the landing
  page. Only titles and summaries are public, as on `/learn` today.
- **Elements overlapping** at any width from 320 px to wide desktop. The draft had this
  bug once.

## Constraints

- **Stack:** Next.js 16.5 App Router, React 19.3, Tailwind v4. Read
  `node_modules/next/dist/docs` before writing Next code (`AGENTS.md`).
- **Design system:** use the existing tokens in `globals.css`, plus the `Button` and
  `Tag` components and the `PAGE_NAV` page crossfade. Durations are ≤ 0.4 s.
- **Dependencies:** no new runtime dependency.
- **Security:** keep the security headers and CSP as they are. The typing effect and
  the palette need no inline script.
- **English copy:** goes in `messages/en.json` through `t()`, like the rest of the site.
- **Tests:** existing behaviour tests (sidebar, access, session, lesson gate) keep
  passing or are updated to the new structure. New pieces get tests in the same
  style (render to static markup, plus unit tests for pure helpers).

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Rebuild inside the existing shell. Add a `TopBar` to the root layout, cut `Sidebar` down to headlines, move progress into `AccountMenu`, and write the landing page as server components with three small client islands (typing, fade-in, palette). | Reuses the tested access, session, progress and focus-trap code. One shell for every page, which is what the owner drew. |
| B | A separate marketing layout for `/` only, keeping the old sidebar elsewhere. | Less change, but two navigation styles on one site, and the owner's sidebar would appear only on the landing page. |
| C | Port the draft's HTML and vanilla JS more or less as is. | Fastest, but it bypasses the session-aware links, the access rules, i18n and the tests. The draft was a mock, not production code. |

**A is the only approach that fits.** B splits the site in two, and C throws away the
safety the current code has. The owner approved the draft; how it is built is my call.

## Decided by the owner

- The structure from their sketch: top bar, sidebar, hero with typing code,
  Introduction, the Lab video section, and the lessons list without boxes.
- The suggestions they picked:
  - one sidebar (Profile and Settings live in the account menu)
  - one job for the main button (sign up, or Continue)
  - a trust line near the top
  - "Curious?" topics as real links to lessons
- The sidebar holds only headlines, with everything account-related in the bottom-left
  account menu.
- The theme button switches with one click and has no options.
- No XP and no Bangla.
- Smooth slide for the sidebar on desktop and phone.

## My calls (owner can override)

- **Guides** show as "Soon" with no link, like the Lab, because no guide pages exist
  yet. The draft's five placeholder guide titles are dropped until the guides are
  written. Search covers lessons only for now.
- **"Settings" is left out** of the account menu. With the theme in the top bar and the
  language gone, there is nothing left to set. "Change password" links to the
  profile's password section.
- **The desktop sidebar hides fully** (as in the draft) instead of shrinking to the old
  60 px icon rail.
- **"Basic topics" links to `/learn`** and "Introduction" to `/#intro`.
- **The phone breakpoint stays at 768 px** (the site's existing `md`), not the draft's
  900 px.
- **Unknown session:** the hero button says "Start learning".
- **Copy changes from the draft:**
  - "Why the first visit is slow" became "Why the second visit is faster".
  - "What an API key is" became "What an API really is".
  - "What happens when you type a web address" was added.
- **The draft's "Preview as" switch** is a draft-only tool and is not built.

## Left to the builder

- **Exact snippet text:** short, correct, readable, Node-flavoured TypeScript, about 8
  to 12 lines each. Show no real secrets. Write passwords as hashed with argon2.
- **Fine visual values:** typing speed, pause length, the stagger delays, and the exact
  icons, within the motion rules above.
- **Component and file names**, and how the client islands are split, within approach A.

# Landing page v2: design

Date: 2026-12-15. Branch: `feat/landing-v2`. Status: approved by the owner from a clickable
preview (`.superpowers/brainstorm/landing-v2/preview.html`, gitignored, not committed).

## Intent and why

The owner wants a landing page that feels alive and shows what BackStack is about: learning
backend by running real servers. It takes its feel from animate-ui.com (dark, huge centred
headline, command pill, interactive demos, framed app windows, quiet motion) without copying
its text, code, assets or name. The owner's brief adds a sliding terminal as the hero,
runnable task cards, a review lane and a ring of "rolling windows" with live course numbers.
The owner called the preview "totally sick" and asked to build it.

## Goals

The home page (`/`), top to bottom:

1. **Nav:** wordmark, Learn (`/learn`), Lab (`/lab`), Review with a "Soon" tag (no link),
   the one-circle theme button, Sign in (or the account when signed in).
2. **Hero:** large centred headline with one muted phrase, one or two lines of subtext, the
   command pill, and two buttons: the primary one is "Start learning" (signed out) or the
   existing personal next step (signed in); the secondary one is "Browse tasks" (`/lab`).
3. **Sliding terminal:** a framed window whose panes slide like tiling windows: lesson,
   then the terminal typing `npx backstack-lab check 01-health-check`, then the server's
   response. It loops, has a Pause button, and on phones the panes take turns.
4. **Rolling windows, "The whole course, live":** tilted cards orbiting the logo. Counts are
   computed from the content at build time: languages, Foundations lessons, track lessons,
   Lab challenges, Try it exercises. Other cards: status code ticker, a working theme switch,
   a "Pass saved" toast, an example progress bar (labelled as an example), a lesson's steps.
5. **Every lesson, runnable:** the real Lab challenges as cards, each playing one request
   from its checks on hover, focus or tap, linking to its challenge page.
6. **Scenario window:** tabs Learn / Solve / Review (Soon), steps on the left, result on the right.
7. **Review lane:** marked "Coming soon"; example code with example comments, said plainly.
8. **Final call to action** with the command pill again, and a one-line footer: "Built by Rafi."

## Decisions (owner-approved through the preview)

- **Honesty:** no invented numbers, stars, users or testimonials. Features that don't exist
  (Review, an in-browser terminal) are shown as "Soon" or as the real local Lab flow.
- **Command pill is real:** `npx backstack-lab list`, with pnpm (`pnpm dlx`), yarn
  (`yarn dlx`) and bun (`bunx`) tabs and a Copy button. No TODO needed.
- **No GitHub button** (only "Rafi" appears on the site).
- **Home has no sidebar:** it lives in its own route group with the thin nav. Every other
  page keeps today's top bar and sidebar.
- **Dark is the default theme site-wide** for visitors with no saved choice; the theme button
  still just switches.
- **Brand colour stays emerald,** kept as the single `--accent` variable. Status colours:
  2xx green, 4xx amber, 404 muted, 5xx red.
- **Fonts:** Geist for everything, Geist Mono for terminal text.
- **Libraries:** shadcn/ui as the base, `motion` (`motion/react`) for springs and blur-in
  swaps, VengeanceUI or ForgeUI pieces where their catalogs fit, installed only through
  their registries.
- **Quality floor:** reduced motion stops all loops and shows final states, keyboard focus
  is visible, semantic HTML, good contrast, checked at 390 px, tablet and desktop.
- **Each section is one small file** in `components/landing/` with a short comment at the
  top saying what it does (the owner is learning to read code).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Rebuild the home page in a `(home)` route group with its own nav; other pages unchanged. | The landing gets the full-width layout the brief needs; two navs to keep consistent. |
| B | Keep the sidebar shell on the home page too. | One nav, but the hero and orbit lose width and the look the owner approved. |

## Build order

1. Nav, hero, command pill, sliding terminal (the old intro, Lab and lessons sections stay
   below until replaced, so `/#intro` keeps working).
2. Rolling windows.
3. Task cards and scenario window.
4. Review lane, final call to action, footer; remove the old sections.

## Left to the builder

Exact copy, spacing, motion timings, which library pieces fit, and how counts are read.

# Lab panel: a sliding terminal on every page

Date: 2026-12-16. Branch: `feat/lab-panel`. Preview (throwaway): `.superpowers/preview/terminal-panel.html`.

## Intent
A learner should see which Lab challenges they have passed from any page, without going to the Lab. A panel slides in from the right edge in a terminal style, with a green check circle for each passed challenge.

## Goals
- A "Terminal" button in the top bar opens a panel from the right. Ctrl+` toggles it, Esc and the close button shut it.
- One row per challenge (all seven, lesson order): green check and "passed 12 Dec" when passed, an empty circle when not. Each row links to its challenge page. Footer: "3 of 7 passed" and a thin bar.
- On desktop the page makes room (padding) instead of being covered. On a phone the panel is full width over the page.
- Signed-out visitors see one line, "Sign in to see your passes", with a link.

## Non-goals
- Not a shell: nothing can be typed. The `$ backstack-lab list --passed` line is styling.
- No per-test-case history (it needs new storage). Per challenge only, from the existing `lab_passes`.
- No new API route and no new table.
- Not on the home page (it sits outside the shared site layout).
- No live "running" row in the panel in this version; the challenge page's own window already shows live runs.

## Approaches
1. **Server data in the shared layout (chosen).** `SiteLayout` fetches `getLabPasses()` for signed-in users and passes the slug-to-date map to `AppShell`, which renders the new `LabPanel`. After a pass, the challenge page already calls `router.refresh()`, which re-renders the layout, so the new check appears without extra code. Cost: one cached API call per full page load for signed-in users.
2. Panel fetches on open through a client route. Cheaper on page loads, but adds a route and a loading state. Not worth it for one small call.
3. Poll from the panel for live rows. More code and load; the challenge page covers this already.

## Decisions (mine, changeable)
- Position: right (the user's choice). Width 22rem; `top-14` under the header; z-index above the page, below the search dialog.
- The open state is remembered per tab with `sessionStorage`, so navigating keeps it open; first visit starts closed.
- Closed panel is `inert` so it cannot take focus; opening moves focus to the close button, closing returns it to the Terminal button.
- Reduced motion: no slide, it just appears.
- A failed pass lookup shows "Couldn't load your passes right now" instead of "0 of 7".

## Done looks like
Signed in with three passes: the button opens the panel, three green checks with dates, "3 of 7 passed". Passing a challenge adds its check after the page refreshes. Signed out: the sign-in line. Tests pass.

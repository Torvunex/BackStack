# BackStack: Landing Page and Site Shell Redesign

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the owner's approved draft into the real web app. That covers the top bar, a sidebar of headlines, an account menu that holds everything else, search, a one-click theme button, the new landing page, and a `/learn` list without boxes.

**Architecture:** This rebuilds inside the existing shell.
- A client `AppShell` replaces `MobileNav`. It owns the top bar, the desktop hide/show and the phone drawer.
- `Sidebar` (server) shrinks to headline links plus the bottom-left account corner.
- Progress moves into `AccountMenu`.
- The landing page is a server component with two small client islands: the typing code window and the scroll fade-in. The search palette is a third island, in the top bar.

**Tech Stack:** Next.js 16.5 App Router, React 19.3, Tailwind v4, Vitest (node environment; components are tested with `renderToStaticMarkup`).

**Spec:** `docs/superpowers/specs/2026-12-07-landing-and-shell-redesign-design.md` (S1–S7). The approved visual reference is the draft `.superpowers/brainstorm/1009-1796413677/content/landing-draft.html` (gitignored; read it for spacing and motion, don't copy its code).

## Global Constraints
- Branch `feat/landing-redesign`. It already has the English-only and no-XP changes.
- No new runtime dependency. No animation, search or syntax-highlighting library.
- All motion is ≤ 0.4 s. Under `prefers-reduced-motion: reduce`, motion is instant or none.
- Colours are neutral greys plus the one emerald (`--accent`). Use the existing tokens in `globals.css`, the `Button` and `Tag` components, and `PAGE_NAV` for in-app links. No emoji, and no XP anywhere.
- All copy goes in `apps/web/src/messages/en.json` and is used through `t(lang, key)`. Copy written in this plan is exact.
- Only lesson titles, summaries, slugs and minutes may reach the client from layout-level data, never lesson bodies.
- The phone breakpoint is the existing `md` (48rem = 768 px).
- Before writing Next code, read the relevant guide in `node_modules/next/dist/docs` (`AGENTS.md`).
- Tests run in node: `renderToStaticMarkup` for components, plain unit tests for helpers. Interactive behaviour is checked in the browser in Task 7.
- Commands, from the repo root:
  - tests: `npx vitest run <path>`
  - typecheck: `npm run typecheck -w @backstack/web`
  - build: `npm run build -w @backstack/web`

## Review Focus
1. **Theme on first visit:** with the theme on "system" on a dark device, the first click goes to light, not to dark again (Task 1 test).
2. **Odd search input:** typing `(`, `.*` or only spaces must not throw. Only spaces counts as empty and shows the first 8 lessons in order (Task 2 test).
3. **Signed in, progress unavailable** (API hiccup): the hero falls back to "Start learning" and leaves out the lesson count, and the account menu leaves out progress and Continue. Neither may crash (Task 4 and Task 6 tests).
4. **Signed in, every lesson done or skipped:** the hero says "Review the course" and the account menu has no Continue (Task 4 and Task 6 tests).
5. **Collapsed cookie on a phone:** a visitor who hid the sidebar on desktop and then opens the site on a phone still gets a working drawer. The collapse affects ≥ 768 px only (Task 3 CSS, checked in Task 7).

---

## File Structure
- `apps/web/src/lib/theme.ts` (new): `nextTheme`.
- `apps/web/src/lib/search.ts` (new): `SearchItem`, `toSearchItems`, `searchLessons`.
- `apps/web/src/lib/access.ts`: add `lessonLink`.
- `apps/web/src/lib/landing.ts` (new): `heroAction`, `CURIOUS`, `SNIPPETS`.
- `apps/web/src/components/shell/` (new folder):
  - `AppShell.tsx` (client): top bar, sidebar column, drawer.
  - `ThemeButton.tsx` (client)
  - `SearchPalette.tsx` (client)
- `apps/web/src/components/sidebar/`:
  - `Sidebar.tsx`: headlines and the account corner.
  - `AccountMenu.tsx`: gains progress and Continue.
  - `parts.tsx`: new icons, rail styles removed.
  - Delete `MobileNav.tsx`, `ThemeSwitch.tsx` and `CollapseButton` (in `SidebarControls.tsx`).
- `apps/web/src/components/landing/` (new): `TypingCode.tsx` (client), `Reveal.tsx` (client), `LandingView.tsx` (server).
- `apps/web/src/components/course/LessonRow.tsx`: no-box row.
- `apps/web/src/app/layout.tsx`, `app/page.tsx`, `app/learn/page.tsx`, `app/profile/page.tsx`, `app/globals.css`, `messages/en.json`.

---

### Task 1: One-click theme button

**Files:**
- Create: `apps/web/src/lib/theme.ts`, `apps/web/src/components/shell/ThemeButton.tsx`
- Test: `apps/web/src/lib/theme.test.ts`, `apps/web/src/components/shell/shell.test.tsx`
- Modify: `apps/web/src/components/sidebar/parts.tsx` (add `sun` and `moon` icons), `apps/web/src/messages/en.json`

**Interfaces:**
- Produces:
  - `nextTheme(current: Theme, systemDark: boolean): "light" | "dark"`
  - `<ThemeButton lang={Lang} theme={Theme} />`

- [ ] **Step 1: Write the failing tests**

```ts
// lib/theme.test.ts
it("switches explicit themes", () => {
  expect(nextTheme("dark", false)).toBe("light");
  expect(nextTheme("light", true)).toBe("dark");
});
it("from system, goes to the opposite of what the device shows", () => {
  expect(nextTheme("system", true)).toBe("light");
  expect(nextTheme("system", false)).toBe("dark");
});
```

```tsx
// components/shell/shell.test.tsx (mock next/navigation as sidebar.test.tsx does)
it("ThemeButton renders both icons, one shown per theme by CSS, and no option list", () => {
  const html = renderToStaticMarkup(<ThemeButton lang="en" theme="system" />);
  expect(html).toContain('aria-label="Switch between light and dark"');
  expect(html).toContain("dark:hidden"); // sun: light only
  expect(html).toContain("dark:block");  // moon: dark only
  for (const label of [">Light<", ">Dark<", ">Auto<"]) expect(html).not.toContain(label);
});
```

- [ ] **Step 2: Run** `npx vitest run apps/web/src/lib/theme.test.ts apps/web/src/components/shell`. Expected: FAIL, because the modules don't exist yet.

- [ ] **Step 3: Implement**
  - **`nextTheme`:** in `lib/theme.ts`.
  - **`ThemeButton`:** a 32 px round icon button.
    - **Icons:** the moon has `hidden dark:block` and the sun has `block dark:hidden`. The existing `dark:` variant already covers `system` on a dark device, so the server render is correct with no flash.
    - **On click:** compute `nextTheme(current, matchMedia("(prefers-color-scheme: dark)").matches)`, set `document.documentElement.dataset.theme`, then `await savePrefs({ theme })` and `router.refresh()`.
    - **Server-prop sync:** follow `ThemeSwitch`'s rule that a newer server prop wins.
    - **Copy:** add the message key `"theme.toggle": "Switch between light and dark"`.
  - **Icons in `parts.tsx`:**
    - `sun`: `<circle cx="12" cy="12" r="4"/>` plus the eight 2-unit rays.
    - `moon`: `<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>`

- [ ] **Step 4: Run the same command.** Expected: PASS.

- [ ] **Step 5: Commit** `feat(web): one-click theme button`

---

### Task 2: Lesson links and search palette

**Files:**
- Create: `apps/web/src/lib/search.ts`, `apps/web/src/components/shell/SearchPalette.tsx`
- Modify: `apps/web/src/lib/access.ts`, `apps/web/src/app/learn/page.tsx` (use `lessonLink`), `messages/en.json`
- Test: `apps/web/src/lib/search.test.ts`, `apps/web/src/lib/access.test.ts`, `components/shell/shell.test.tsx`

**Interfaces:**
- Produces:
  - `lessonLink(slug: string, signedOut: boolean): string`. This is `/learn/<slug>`, or `loginHref` of it when `signedOut && !isFree(slug)`.
  - `type SearchItem = { slug: string; title: string; summary: string }`
  - `toSearchItems(lessons: LessonMeta[]): SearchItem[]`
  - `searchLessons(items: SearchItem[], query: string, limit = 8): SearchItem[]`
  - `<SearchPalette lang items={SearchItem[]} signedOut={boolean} />`. It renders its own trigger button and the dialog.

- [ ] **Step 1: Write the failing tests**

```ts
// access.test.ts
it("lessonLink sends signed-out visitors to sign-in for locked lessons only", () => {
  expect(lessonLink("00-welcome", true)).toBe("/learn/00-welcome");
  expect(lessonLink("06-json", true)).toBe("/login?next=%2Flearn%2F06-json");
  expect(lessonLink("06-json", false)).toBe("/learn/06-json");
});
// search.test.ts (items: 11 fixtures, item i has title `Lesson ${i}`, item 6 has title "JSON" and summary "The text format almost every API uses")
it("matches title or summary, case-insensitively, in course order", () => {
  expect(searchLessons(items, "json").map((i) => i.slug)).toEqual(["l6"]);
  expect(searchLessons(items, "API USES").map((i) => i.slug)).toEqual(["l6"]);
});
it("treats an empty or spaces-only query as everything, capped at 8", () => {
  expect(searchLessons(items, "   ")).toHaveLength(8);
  expect(searchLessons(items, "")[0].slug).toBe("l0");
});
it("treats special characters literally and never throws", () => {
  expect(() => searchLessons(items, "(.*")).not.toThrow();
  expect(searchLessons(items, "(.*")).toEqual([]);
});
it("toSearchItems keeps only slug, title and summary", () => {
  expect(Object.keys(toSearchItems([lessonMeta])[0]).sort()).toEqual(["slug", "summary", "title"]);
});
// shell.test.tsx
it("SearchPalette renders a closed trigger with the shortcut chip", () => {
  const html = renderToStaticMarkup(<SearchPalette lang="en" items={[]} signedOut />);
  expect(html).toContain("Search lessons…");
  expect(html).toContain("Ctrl K");
  expect(html).not.toContain('role="dialog"');
});
```

- [ ] **Step 2: Run** `npx vitest run apps/web/src/lib/search.test.ts apps/web/src/lib/access.test.ts apps/web/src/components/shell`. Expected: FAIL.

- [ ] **Step 3: Implement**
  - **`searchLessons`:** plain `toLowerCase().includes()` on the trimmed query. No RegExp.
  - **`SearchPalette`:**
    - **Trigger:** the magnifier, a "Search lessons…" label (`max-md:sr-only`), and the chip. The chip reads `Ctrl K`, or `⌘ K` once mounted on a Mac (`navigator.platform` starts with "Mac"). Server-render `Ctrl K`.
    - **Opening:** the trigger, or Ctrl/⌘ + K anywhere (`preventDefault`). Escape, a click on the backdrop, or choosing a result closes it, and focus goes back to the trigger.
    - **Dialog:** `role="dialog"`, `aria-modal`, `aria-label="Search lessons"`. Inside: an input with `role="combobox"` and `aria-controls` pointing at a `role="listbox"`. Each result is `role="option"` with `aria-selected`.
    - **Results:** the first result is selected. ↑/↓ move the selection, wrapping around. Enter does `router.push(lessonLink(slug, signedOut))`. Each row shows the title, and the summary truncated on one line.
    - **No match:** show "No lessons match".
  - **Copy:** add the keys `"search.open": "Search lessons…"`, `"search.label": "Search lessons"`, `"search.empty": "No lessons match"`.
  - **`app/learn/page.tsx`:** replace its inline `signedOut && !isFree(...) ? loginHref(...) : href` with `lessonLink`.

- [ ] **Step 4: Run the same command.** Expected: PASS.

- [ ] **Step 5: Commit** `feat(web): lesson search palette and lessonLink`

---

### Task 3: App shell (top bar, headline sidebar, drawer, desktop hide)

**Files:**
- Create: `apps/web/src/components/shell/AppShell.tsx`
- Modify: `apps/web/src/app/layout.tsx`, `components/sidebar/Sidebar.tsx`, `components/sidebar/SidebarControls.tsx` (delete `CollapseButton`), `components/sidebar/parts.tsx` (drop `rail:` classes and the segment styles; add the `intro`, `guides` and `close` icons), `app/globals.css` (delete the `rail` variant; add the shell motion), `messages/en.json`
- Delete: `components/sidebar/MobileNav.tsx`, `components/sidebar/ThemeSwitch.tsx`
- Test: `components/sidebar/sidebar.test.tsx`, `components/shell/shell.test.tsx`

**Interfaces:**
- Consumes: `ThemeButton` (Task 1), `SearchPalette`, `toSearchItems` (Task 2).
- Produces:
  - `<AppShell lang theme collapsed={boolean} searchItems={SearchItem[]} signedOut={boolean} sidebar={ReactNode}>{children}</AppShell>`
  - `<Sidebar lang session progress lessons />`. The `theme` and `collapsed` props are gone.

- [ ] **Step 1: Update `sidebar.test.tsx` to the new structure (failing)**
  - **Keep:** the signed-out sign-up and sign-in links with `next=%2Flearn`, "unknown shows neither", "no language switch", "uses no emoji" and "no XP".
  - **Remove:** the theme-label test and the `data-collapsed` test, because both move to AppShell.
  - **Change** the signed-in test so the sidebar body no longer contains "Foundations" (progress is now in the menu) but still contains "rafi@example.com".
  - **Add:**

```tsx
it("shows only the headline links, with Guides and Lab marked Soon and unlinked", () => {
  const html = render({ status: "signedOut" }, null);
  for (const label of [">Home<", ">Basic topics<", ">Introduction<", ">Guides<", ">Lab<"]) expect(html).toContain(label);
  expect(html).toContain('href="/learn"');
  expect(html).toContain('href="/#intro"');
  expect(html.match(/aria-disabled="true"/g)?.length).toBe(2);
  expect(html.match(/>Soon</g)?.length).toBe(2);
  expect(html).not.toContain("Lesson 3"); // no lesson list
});
```

  - **Add in `shell.test.tsx`:**

```tsx
it("AppShell renders the top bar and the server-side collapsed state", () => {
  const html = renderToStaticMarkup(
    <AppShell lang="en" theme="dark" collapsed searchItems={[]} signedOut sidebar={<nav>side</nav>}><p>page</p></AppShell>,
  );
  expect(html).toContain('data-collapsed="true"');
  expect(html).toContain('aria-label="Toggle sidebar"');
  expect(html).toContain(">BackStack<");
  expect(html).toContain("Ctrl K");
  expect(html).toContain("Switch between light and dark");
});
```

- [ ] **Step 2: Run** `npx vitest run apps/web/src/components/sidebar apps/web/src/components/shell`. Expected: FAIL.

- [ ] **Step 3: Implement**

  **Sidebar**
  - **Links, top to bottom:** Home `/`, Basic topics `/learn`, Introduction `/#intro`, then Guides and Lab as `aria-disabled` placeholders with no href and a `Soon` tag, copying the current Lab placeholder.
  - **Spacer:** `flex-1`.
  - **Account corner:** signed in shows `AccountMenu`, signed out shows `AuthButtons`, unknown shows nothing.
  - **Removed:** `ProgressBlock`, `SignUpBlock` and `ThemeSwitch`. The logo row moves to the top bar.
  - **Copy:** add `"nav.basics": "Basic topics"`, `"nav.intro": "Introduction"`, `"nav.guides": "Guides"`, `"shell.toggle": "Toggle sidebar"`.

  **AppShell layout**
  - **Top bar:** a sticky header, `h-14`, that is `border-b`, full width, `z-40`. In order: hamburger, logo link, `SearchPalette` (it grows to centre on desktop), `ThemeButton`.
  - **Below the top bar:** the sidebar column and the page.
    - Desktop: a two-column grid, `md:grid-cols-[15rem_1fr]`, which becomes `md:grid-cols-[0_1fr]` when `data-collapsed="true"`.
    - The sidebar column is sticky at `top-14` with height `calc(100dvh-3.5rem)`.
    - Page content goes in the existing `<ViewTransition>` and `<main>`.

  **AppShell hamburger**
  - **Desktop:** toggles collapsed, writes `data-collapsed` and calls `saveSidebarCollapsed`, as `CollapseButton` did.
  - **Phone:** toggles the drawer. Pick the branch with `matchMedia("(min-width: 48rem)")` at click time.
  - **Icon:** `menu`, which becomes `close` while the drawer is open.
  - **`aria-expanded`:** on desktop it means not collapsed; on a phone it means the drawer is open.

  **AppShell drawer**
  - Port `MobileNav`'s behaviour unchanged: the scrim, Escape that respects `defaultPrevented`, the route-change close, the link-click close, the focus trap, focus returning to the hamburger, and closing at the breakpoint. Drop its own header.
  - The drawer sits below the top bar (`top-14`), is `w-72 max-w-[85vw]`, and has a soft right shadow.

  **Motion in `globals.css`** (use an `--ease-drawer: cubic-bezier(.32,.72,0,1)` token and `--dur-drawer: 400ms`)
  - Desktop: transition `grid-template-columns`. The collapsed sidebar goes to `opacity-0 -translate-x-6 invisible`, and visibility flips after the slide.
  - Phone: the drawer goes from `-translate-x-full invisible` to `translate-x-0 visible`. The scrim fades in. The links fade and slide 12 px, staggered by 30 ms each (`--i` on each link), only while open.
  - Wrap all of it so that `prefers-reduced-motion: reduce` makes it instant.

  **Layout and cleanup**
  - **`layout.tsx`:**
    - Always load `listLessonsOrEmpty()`.
    - Load `getProgress()` only when signed in.
    - Pass `toSearchItems(lessons)` to `AppShell`, and pass `<Sidebar … />` as `sidebar`.
  - **Delete:**
    - the `rail` custom variant and every `rail:` class (`grep -rn "rail:" apps/web/src` must print nothing)
    - `segmentGroupClass` and `segmentClass`
    - the `sidebar.collapse`, `sidebar.expand`, `sidebar.openMenu`, `theme.label`, `theme.system`, `theme.light` and `theme.dark` keys, once unused

- [ ] **Step 4: Run** `npx vitest run apps/web` and `npm run typecheck -w @backstack/web`. Expected: PASS, and the typecheck is clean.

- [ ] **Step 5: Commit** `feat(web): top bar, headline sidebar and animated drawer`

---

### Task 4: Account menu with progress

**Files:**
- Modify: `components/sidebar/AccountMenu.tsx`, `components/sidebar/Sidebar.tsx` (pass `progress` and `lessons`), `app/profile/page.tsx` (`id="password"` on the section that wraps `ChangePasswordForm`), `messages/en.json`
- Test: `components/sidebar/sidebar.test.tsx`

**Interfaces:**
- Consumes: `nextUp` (`lib/course.ts`), `Progress` (`lib/session.ts`).
- Produces:
  - `<AccountMenu lang user progress={Progress | null} lessons={LessonMeta[]} />`
  - exported `<MenuProgress lang progress lessons />`
  - exported `menuLinks(next: LessonMeta | null): { href: string; key: string; icon: IconName; params?: Record<string, string> }[]`

- [ ] **Step 1: Write the failing tests**

```tsx
it("MenuProgress shows the course line, bar and streak", () => {
  const html = renderToStaticMarkup(<MenuProgress lang="en" progress={{ completed: slugs.slice(0, 3), skipped: [], streak: 4 }} lessons={lessons} />);
  expect(html).toContain("Foundations · 3 of 11");
  expect(html).toContain("4-day streak");
  expect(html).not.toContain("XP");
});
it("MenuProgress renders nothing without progress", () => {
  expect(renderToStaticMarkup(<MenuProgress lang="en" progress={null} lessons={lessons} />)).toBe("");
});
it("menuLinks lists Continue first, then Profile, Change password, Redo the interview", () => {
  expect(menuLinks(lessons[3]).map((l) => l.href)).toEqual(["/learn/l3", "/profile", "/profile#password", "/welcome?redo=1"]);
});
it("menuLinks drops Continue when there is no next lesson", () => {
  expect(menuLinks(null).map((l) => l.href)).toEqual(["/profile", "/profile#password", "/welcome?redo=1"]);
});
```

- [ ] **Step 2: Run** `npx vitest run apps/web/src/components/sidebar`. Expected: FAIL.

- [ ] **Step 3: Implement**
  - **Menu contents, in order:** `MenuProgress` (plain text, not a menu item, with `aria-hidden` removed), then the `menuLinks(nextUp(...))` items as `role="menuitem"`, then a divider, then Sign out.
  - **When `MenuProgress` shows:** port the old `ProgressBlock` rules. The course line needs both progress and lessons; the streak needs progress.
  - **Keyboard behaviour:** unchanged; the arrow keys walk only the menu items.
  - **Menu width:** 236 px.
  - **Copy:** add `"account.password": "Change password"`. Reuse `sidebar.continue`, `sidebar.course` and `sidebar.streak`.

- [ ] **Step 4: Run** `npx vitest run apps/web` and the typecheck. Expected: PASS.

- [ ] **Step 5: Commit** `feat(web): progress and Continue in the account menu`

---

### Task 5: `/learn` rows without boxes

**Files:**
- Modify: `components/course/LessonRow.tsx`, `messages/en.json`
- Test: `components/course/course.test.tsx`

**Interfaces:**
- Produces: `LessonRow`, with the same props as today. It is reused by the landing page in Task 6.

- [ ] **Step 1: Add the failing tests** (the existing three keep passing)

```tsx
it("is a plain row: two-digit number, title, summary, See more, no card box", () => {
  const html = renderToStaticMarkup(<LessonRow lang="en" lesson={lessons[2]} index={2} state="todo" href="/learn/c" free={false} />);
  expect(html).toContain(">02<");
  expect(html).toContain("See more");
  expect(html).not.toContain("bg-surface");
  expect(html).not.toContain("rounded-xl");
});
it("shows a check instead of the number when done", () => {
  const html = renderToStaticMarkup(<LessonRow lang="en" lesson={lessons[2]} index={2} state="done" href="/learn/c" free={false} />);
  expect(html).not.toContain(">02<");
  expect(html).toContain("<svg");
});
```

- [ ] **Step 2: Run** `npx vitest run apps/web/src/components/course`. Expected: FAIL.

- [ ] **Step 3: Implement**
  - **Row link:** the whole row is one `<Link>`, a grid of number / text / right side with `border-b border-border py-5` and no background, border box or radius.
  - **Number:** `String(index).padStart(2, "0")` in `text-subtle tabular-nums`. When done, a check icon replaces it.
  - **Text:** the title (`font-semibold`) and the summary below it.
  - **Right side:** the status tag, the minutes, and "See more →".
  - **Hover:** the title turns `text-accent-text` and the arrow moves `translate-x-0.5`. Keep the `fade-up` stagger.
  - **Unchanged:** `NumberCircle` stays as it is for `SkipMode`.
  - **Copy:** add `"learn.seeMore": "See more"`.

- [ ] **Step 4: Run** `npx vitest run apps/web`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(web): lesson list without boxes`

---

### Task 6: Landing page

**Files:**
- Create: `apps/web/src/lib/landing.ts`, `components/landing/LandingView.tsx`, `components/landing/TypingCode.tsx`, `components/landing/Reveal.tsx`
- Modify: `apps/web/src/app/page.tsx` (it loads data and renders `LandingView`), `app/globals.css` (caret blink, reveal), `messages/en.json`
- Test: `apps/web/src/lib/landing.test.ts`, `components/landing/landing.test.tsx`

**Interfaces:**
- Consumes: `lessonLink` (Task 2), `LessonRow` (Task 5), `nextUp`, `courseMinutes`, `roundedMinutes`, `getSession`, `getProgress`, `listLessons`.
- Produces:
  - `heroAction(session: Session, progress: Progress | null, lessons: LessonMeta[]): { key: string; params?: Record<string, string>; href: string }`
  - `CURIOUS: { text: string; tag: string; slug: string }[]`
  - `SNIPPETS: { file: string; tab: string; code: string }[]`
  - `<LandingView lang session progress lessons />`

- [ ] **Step 1: Write the failing tests**

```ts
// landing.test.ts
it("heroAction: signed out → sign up", () => {
  expect(heroAction({ status: "signedOut" }, null, lessons)).toEqual({ key: "home.getStarted", href: "/register?next=%2Flearn" });
});
it("heroAction: signed in → Continue to the next lesson", () => {
  expect(heroAction(signedIn, { completed: ["l0"], skipped: [], streak: 1 }, lessons))
    .toEqual({ key: "sidebar.continue", params: { title: "Lesson 1" }, href: "/learn/l1" });
});
it("heroAction: signed in, all done → Review the course", () => {
  expect(heroAction(signedIn, { completed: slugs, skipped: [], streak: 1 }, lessons)).toEqual({ key: "home.review", href: "/learn" });
});
it("heroAction: unknown session or missing progress → Start learning", () => {
  expect(heroAction({ status: "unknown" }, null, lessons)).toEqual({ key: "home.start", href: "/learn" });
  expect(heroAction(signedIn, null, lessons)).toEqual({ key: "home.start", href: "/learn" });
});
it("every Curious link points at a lesson that exists", async () => {
  const real = new Set((await listLessons()).map((l) => l.slug)); // reads content/foundation
  for (const c of CURIOUS) expect(real.has(c.slug)).toBe(true);
  expect(CURIOUS).toHaveLength(8);
});
it("has the four snippets, with no secrets in them", () => {
  expect(SNIPPETS.map((s) => s.tab)).toEqual(["Login", "Password", "Database", "Endpoint"]);
  for (const s of SNIPPETS) expect(s.code).not.toMatch(/postgres:\/\/\w+:\w+@|sk_live|password\s*=\s*["'][^"']+["']/i);
});
```

```tsx
// landing.test.tsx (mock next/navigation)
it("signed out: trust line from content, sign-up button, Curious links via lessonLink, all lessons, no XP", () => {
  const html = renderToStaticMarkup(<LandingView lang="en" session={{ status: "signedOut" }} progress={null} lessons={realishLessons} />);
  expect(html).toContain("Free · 11 short lessons · about 80 minutes · Node.js or Python");
  expect(html).toContain("Learn how the backend really works.");
  expect(html).toContain("Get started, it&#x27;s free");
  expect(html).toContain('href="/login?next=%2Flearn%2F06-json"'); // a locked Curious link
  expect(html).toContain('id="intro"');
  expect(html).toContain('id="lab"');
  expect(html.match(/See more/g)?.length).toBe(11);
  expect(html).not.toMatch(/\bXP\b/);
});
it("signed in: Continue button and welcome-back note", () => {
  const html = renderToStaticMarkup(<LandingView lang="en" session={signedIn} progress={{ completed: ["00-welcome"], skipped: [], streak: 1 }} lessons={realishLessons} />);
  expect(html).toContain("Continue: How the internet works");
  expect(html).toContain("Welcome back, Rafi. You&#x27;re 1 of 11 lessons in.");
});
```

`realishLessons` is 11 fixtures with the real slugs (`00-welcome` … `10-deploying-a-backend`), titles and minutes that sum to 79.

- [ ] **Step 2: Run** `npx vitest run apps/web/src/lib/landing.test.ts apps/web/src/components/landing`. Expected: FAIL.

- [ ] **Step 3: Implement**

  **Content and copy**
  - **`CURIOUS`:** exactly the spec's S6 table, with the tags Authentication, Status codes, Sessions, Caching, REST APIs, Deploying, JSON, The internet.
  - **`SNIPPETS`:** the files `auth/login.ts`, `auth/password.ts`, `db/index.ts`, `routes/notes.ts`. Each is 8–12 lines of readable Node TypeScript:
    - login checks a user
    - password hashes with argon2
    - db connects using `process.env.DATABASE_URL`
    - the endpoint is a GET/POST notes route

    The text is the builder's to write.
  - **Copy:** add these keys:
    - `"home.trust": "Free · {n} short lessons · about {min} minutes · Node.js or Python"`
    - `"home.title": "Learn how the backend really works."`
    - `"home.subtitle": "Plain-language lessons on servers, APIs, databases and logins, then build a real API yourself. No experience needed."`
    - `"home.getStarted": "Get started, it's free"`
    - `"home.start": "Start learning"`
    - `"home.review": "Review the course"`
    - `"home.how": "How it works"`
    - `"home.noteOut": "No card, no ads. Your progress is saved to your free account."`
    - `"home.noteIn": "Welcome back, {name}. You're {done} of {total} lessons in."`
    - `"home.noteInShort": "Welcome back, {name}."`
    - `"home.scroll": "Scroll"`
    - `"home.codeAlt": "A code window typing short examples: a login check, password hashing, a database connection and an API endpoint."`
    - `"home.introKicker": "Introduction"`
    - `"home.introTitle": "Everything a beginner needs, in order."`
    - `"home.introLead": "Short lessons, one idea at a time. Read, check yourself, then practise."`
    - the four topic titles and bodies from the draft, with "What you get" reading "Progress that is saved, a daily streak, a final project exam, and soon a lab to run your code right in the browser."
    - `"home.curiousTitle": "Curious? Start anywhere."`
    - `"home.curiousLead": "A few things people are surprised to learn."`
    - `"home.labKicker": "Top facilities"`
    - `"home.labTitle": "The Lab: write code, get it checked instantly."`
    - `"home.labLead": "A short film of the real Lab interface goes here, covering every feature."`
    - `"home.labVideo": "Lab walkthrough · coming soon"`
    - the three features: "Real challenges" / "Build endpoints that are tested the way a real backend is.", "Instant feedback" / "See which tests pass and why the others fail.", "Node.js or Python" / "Same lessons, your choice of language."
    - `"home.lessonsKicker": "All lessons"`
    - `"home.lessonsTitle": "The foundation course"`
    - `"home.lessonsLead": "{n} short lessons. The first one is free to read without an account."`
    - `"home.footer": "Built for learners everywhere"`

    Drop the old `home.cta` and `home.subtitle` text where it is replaced.

  **`LandingView` (server)**
  - **Hero:** a two-column grid on `lg`, stacked below that.
  - **Note under the buttons:**
    - Signed out: `home.noteOut`.
    - Signed in with progress: `home.noteIn`.
    - Signed in without progress: `home.noteInShort`.
    - Unknown: no note.
  - **Lessons list:** `LessonRow` with `href = lessonLink(slug, session.status === "signedOut")` and a state from progress, as `/learn` computes it.
  - **Video area:** an `aspect-video` box with a play mark and the caption, plus an optional `videoId?: string` prop (unset for now) that renders `VideoPlayer` instead.
  - **Sections:** `#intro`, `#lab` and `#lessons` use `scroll-mt-16` so the sticky top bar doesn't cover their headings.

  **`TypingCode` (client)**
  - **Typing:** one `setTimeout` chain held in a ref, typing about 28 ms per character. It pauses 1.6 s at the end of a snippet, then moves to the next. The tab and file name follow the current snippet.
  - **Rendering:** only this component re-renders. The text uses `text-fg` on `bg-bg`, so it is white on dark and black on light, in a monospace font.
  - **Reduced motion:** shows the first snippet in full and stops.
  - **Cleanup:** clears the timer on unmount and pauses while `document.hidden`.
  - **Accessibility:** `aria-hidden`, with an `sr-only` sentence (`home.codeAlt`) beside it.
  - **Phones:** the file name is hidden below 520 px so the tabs fit.

  **`Reveal` (client)**
  - It wraps a block. After mount, if motion is allowed and the block starts below the viewport, it sets `data-reveal="hidden"`, and an IntersectionObserver flips that to `shown` with a 0.4 s fade-up.
  - Blocks already in view, server HTML and no-JS visitors are never hidden.

  **`app/page.tsx`**
  - Load `getPrefs`, `getSession`, `listLessons`, and `getProgress` only when signed in, then render `LandingView`.
  - Keep the default `<main>` width from the layout. Each section uses its own full-width wrapper inside it, as needed.

- [ ] **Step 4: Run** `npx vitest run apps/web` and the typecheck. Expected: PASS.

- [ ] **Step 5: Commit** `feat(web): new landing page`

---

### Task 7: Cleanup and full verification

**Files:** whatever the checks below turn up. `README.md` changes only if it describes the old sidebar or theme switch.

- [ ] **Step 1: Run the cleanup checks.** Expected: no output from either.
  - `grep -rn "rail:\|ThemeSwitch\|MobileNav\|CollapseButton\|segmentClass" apps/web/src`
  - `node -e "const m=require('./apps/web/src/messages/en.json');for(const k in m)if(!require('child_process').execSync('git grep -c \"'+k+'\" -- apps/web/src \":!apps/web/src/messages\" ; true').toString().trim())console.log(k)"` (unused keys). Keys built at runtime, such as `` `interview.${…}` ``, may show up as false alarms. Check each one before deleting it.

- [ ] **Step 2: Full suite.** Run `npm test`, `npm run typecheck`, then `npm run build -w @backstack/web`. Expected: everything passes, and the build compiles.

- [ ] **Step 3: Check in the browser.** With the `api` and `web` launch configs running, use the browser pane:
  - **Widths and themes:** at 320, 390, 820 and 1280 px wide, in both themes, nothing overlaps and nothing scrolls sideways (`document.documentElement.scrollWidth <= innerWidth`).
  - **Drawer:** opens and closes with the hamburger, the scrim, Escape and a link click. The ✕ shows while it is open.
  - **Collapsed cookie on a phone:** with `bs_sidebar=collapsed` set at 390 px, the drawer still works (Review Focus 5).
  - **Desktop hide:** the sidebar slides away and comes back. A reload keeps the choice with no flash.
  - **Search:** Ctrl K opens it. Typing "json" then Enter goes to the JSON lesson. Signed out, it goes to sign-in.
  - **Theme button:** flips the theme, and a reload keeps it.
  - **Signed out:** the hero shows "Get started, it's free".
  - **Signed in** (as a throwaway local test user, deleted afterwards): the hero shows "Continue: …", and the account menu shows progress, Continue, Profile, Change password (it lands on the password section), Redo the interview and Sign out.
  - **Reduced motion** (emulated): no typing, no slide, no fade.

- [ ] **Step 4: Commit any fixes** with the message `fix(web): <what>`.

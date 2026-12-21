# Lesson pages: steps list, code blocks, finish card

**Why:** learners spend most of their time on lesson pages. Track lessons are mostly steps, commands and code, but the page is a plain column: no sense of where you are, no way to copy a command, and the end of the lesson is a thin row. Second page of the design pass (after /learn, PR #27).

**Approved direction (2026-12-21):** an "on this page" steps list, code blocks with a language label and copy button, and one clear finish card. Also fold in: the /learn heading stops saying "Foundations" when it shows the whole course.

## What the learner sees

- **On this page** (wide screens, ≥1280 px): a sticky list beside the text of the lesson's `##` and `###` headings, `###` indented. The heading in view is marked (accent bar, `aria-current="location"`). Links jump to the heading. Below 1280 px it is not shown; the text keeps its full width.
- **Code blocks:** every fenced block gets a slim header with the language ("Terminal" for bash/sh/shell/powershell, "TypeScript", "Python", "JSON", "SQL", "YAML", "Dockerfile", "nginx", others as written; no label when the fence has none) and a Copy button that copies the block's text and says "Copied" for 2 s. ```` ```tryit ```` fences stay the Try it box.
- **Finish card:** one bordered card at the end: "Mark complete" on the left, the next lesson on the right as "Next lesson" + its title. On the last lesson, only the complete control.
- **/learn heading:** with the course map showing, the heading reads "Your course" and the line under it "Foundations, then the Node.js track." (or Python). Otherwise unchanged.

## Rules

- Heading ids come from one `slugify` used both when listing headings from the MDX source and when rendering `h2`/`h3`, so links always match. Headings inside code fences are ignored. Duplicate slugs get `-2`, `-3`.
- On track lessons, headings come from the source as written; `<Only>` blocks rarely hold headings, and a heading for the other language would simply not be found on the page (the list skips ids missing from the page).
- Copy uses `navigator.clipboard`; if it fails, the button says "Copy failed".
- No new colours: accent only for the current step.

## Approaches considered

1. **Headings parsed from the MDX source + small client scroll-spy (chosen):** server renders the list; the client only marks the current item.
2. A rehype plugin for ids and a client script that reads the DOM: no source parsing, but the list would only exist after hydration.
3. Collapsible "Steps" box above the lesson on every screen size: works on phones, but pushes the lesson down on every visit.

## Tasks

1. `lib/lessonHeadings.ts`: `slugify`, `headingsFromSource`, `textOf`; tests first.
2. `CodeBlock` + `CopyCodeButton`, `codeLabel`; used by `LessonPre` and track MDX; tests.
3. `OnThisPage` (client scroll-spy), heading components; both lesson pages get the two-column layout on wide screens.
4. `LessonFinish` card on both lesson pages; /learn heading text.
5. Browser check (Foundations and track lesson, wide and narrow), full tests and typecheck.

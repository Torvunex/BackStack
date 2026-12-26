# Guides: design

## Intent
Learners who have finished lessons need a place to come back to: short "how do I do this in my real app" pages. Guides are that place. They don't replace lessons. Four topics the lessons never cover (Monetization, Fees, Sandbox, Mono-codebase) are about running a product, and Guides are where those live.

## Goals
- A Guides section with 15 pages: Requests, Responses, Authentication, Sessions, Access control, SaaS versioning, Form validation, Errors, Lists, Networks, Monetization, Mono-codebase, Sandbox, Fees, Roles.
- Pages are found from the sidebar and from site search.
- Code follows the learner's chosen track, like lessons do.

## Non-goals
- No quizzes, no progress, no "complete" control, no Lab challenges.
- No new lesson content and no rewriting of lessons.

## Anti-goals
- Guides that repeat a lesson's text. Each guide gives the short version and links to the lesson that teaches it in depth.
- Essays. Same lean style as lessons: steps, commands, code, a check.

## Approaches
1. **Guides as a third content type next to `content/foundation` and `content/tracks` (chosen).** `content/guides/<slug>/en.mdx` with front matter (title, summary, group, order, related lesson slugs), rendered by the same MDX pipeline with the `<Code>`/`<Only>` blocks. Reuses the track lens, code blocks and search index.
2. Guides as extra Foundations lessons. Rejected: Foundations carry progress and quizzes and are concept-only, Node/Python.
3. One long reference page. Rejected: hard to link to and to search.

## The design (approved by the owner)
- **Route:** `/guides` lists the guides by group; `/guides/<slug>` is one guide.
- **Sidebar:** a Guides entry under Learn and Lab.
- **Groups and order:**
  - Basics: Requests, Responses, Errors, Networks.
  - Users: Authentication, Sessions, Roles, Access control.
  - Data: Form validation, Lists.
  - Product: SaaS versioning, Sandbox, Monetization, Fees, Mono-codebase.
- **Page shape:** title, one-line summary, "Learn it properly" links to the related lessons, then numbered steps with commands and code, and a check where one makes sense (curl, a test). No quiz.
- **Languages:** code blocks follow the learner's track. Guides carry Node, Python and Go code. Rust code is added to every guide by the Rust track plan when Rust ships.
- **Topics with no lesson:**
  - Monetization: taking payments with Stripe (Checkout, subscriptions, the webhook that unlocks a plan).
  - Fees: what Stripe and similar providers charge, and how to show prices and tax.
  - Sandbox: test vs live keys, test cards, a separate test database.
  - Mono-codebase: one repo with web, API and shared code (workspaces), as BackStack does.
- **Search:** guides go into the site search index with their own label.

## Constraints
- Next.js 16 App Router; read `apps/web/AGENTS.md` and `node_modules/next/dist/docs/` before writing Next code.
- Keep the current dark, minimal design.
- Only "Rafi" appears on the site as a person's name.
- Every Go program in a guide is built in Docker (`golang:1.26-alpine`) before it ships; Node and Python snippets are run where they form a program.

## Left to the builder (Claude's calls, marked)
- SaaS versioning means versioning a SaaS API (URL or header versions, deprecation, changelog) plus versioning plans and prices; it links to lesson 16. (Claude's call)
- Exact front matter field names and the content checker's rules for guides, modelled on `lib/tracks.ts`.
- The guide list page's look, within the existing design.

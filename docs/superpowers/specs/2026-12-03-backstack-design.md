# BackStack — Design

Date: 2026-12-03 · Status: approved by owner

## 1. Intent and why

BackStack teaches backend engineering from zero, for students of any age. The owner is a student building it alone, as a first startup and a long-term goal ("make it number one").

What sets it apart is the combination, which nobody else offers in one place:
- guides and roadmaps that show the path,
- language-neutral concept lessons,
- 2D animated videos that make server behaviour visible (e.g. a request travelling through a stack),
- a **lab**: an in-browser workspace terminal plus Codeforces-style challenges, where a judge checks the learner's *running backend*, not printed output.

## 2. Goals, non-goals, anti-goals

**Goals**
- A learner with no backend knowledge can follow the foundation course end to end and then solve challenges in Node.js/TypeScript or Python.
- Challenges are defined once, language-neutrally, and judged by behaviour (HTTP requests, status codes, response bodies, database state, edge cases).
- Free tier is genuinely useful; paid tier funds the running costs.
- Adding a new language later means adding a runner image and a track, not rewriting the judge.

**Non-goals (for now)**
- Languages beyond Node.js/TypeScript and Python.
- Mobile apps, live classes, community features, a marketplace of third-party content.
- Scale beyond what one server can handle.

**Anti-goals** (failures even if it "works")
- The judge lets a learner's code escape the sandbox, reach the internet, or read other learners' data.
- Free usage costs the owner more than they can pay.
- Content depth is sacrificed for feature count. The materials are the product.

## 3. Constraints
- One person, no team, no funding. Everything must be buildable and operable by one developer.
- Running costs must stay near zero until paying users exist.
- Bilingual UI (English and Bengali) is already in the scaffold and stays.

## 4. Approaches considered (judge / lab execution)

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Self-hosted judge on one cheap server: queue, worker, one locked-down container per submission (no outside network, CPU/memory/time limits, throwaway DB). | Lowest cost, full control; the sandbox must be built carefully; one machine limits scale. |
| B | Managed sandbox service (Judge0, E2B, Vercel Sandbox). | Safer and faster to ship, but cost grows with every learner including free ones. |
| C | Run code in the learner's browser (WebContainers, Pyodide). | No server cost or risk; real databases and networking are limited; WebContainers needs a paid commercial licence. |

The owner delegated the choice. **Pick: A**, behind a small `Runner` interface so B can replace it later. C may be used for early beginner exercises only if it is cheap to do. This is the builder's call to revisit, not a decision the owner reviewed in depth.

## 5. Product shape

**Learner path**
1. Sign up, choose UI language (en/bn) and theme.
2. **Foundation course** (language-neutral): how the web works, HTTP, APIs, databases, auth, caching, deployment basics. Text lessons plus 2D animated videos.
3. **Fork:** learner picks Node.js/TypeScript or Python. Each language track has hands-on lessons that reuse the foundation's concepts.
4. **Lab:** workspace terminal and challenges. Learner submits; the judge runs their server and returns a verdict.
5. XP, daily streaks and a portfolio of projects keep them coming back (already modelled in the existing schema).

**Free vs paid** (proposal by the assistant, not decided by the owner)
- Free: the whole foundation course and its videos, a limited set of challenges.
- Paid: the full challenge library, the persistent workspace terminal, advanced tracks, certificates.

## 6. Architecture

Keep the existing monorepo and stack: `apps/web` (Next.js 16, React 19, Tailwind v4), `apps/api` (Express 5, Drizzle, Postgres 17), Redis 7 (queue), `packages/shared` (types and challenge spec schema).

**New pieces**
- `apps/judge`: a worker that pulls submissions from a Redis queue, starts a container, runs the challenge tests against the learner's server, and writes the verdict.
- `runners/node`, `runners/python`: container images, one per language.
- **Challenge spec** (in `packages/shared`): a language-neutral definition: statement, starter files per language, HTTP test cases, optional DB assertions, limits.
- **Content**: lessons as MDX/Markdown in the repo, videos hosted on a cheap video host, referenced by id.

**Judge flow:** submit, enqueue, worker starts a sandbox from the language runner image, learner server boots, the judge sends the spec's requests, compares responses and DB state, stores the verdict, learner sees the result.

**Sandbox rules (non-negotiable):** no outside network, no privileged containers, read-only root filesystem where possible, CPU/memory/pids/time limits, per-run throwaway database, containers destroyed after each run.

## 7. Build order (thin vertical slice first)

1. **Foundations:** decide whether to keep or reset the scaffold schema; auth and sessions; lesson rendering; progress tracking.
2. **Content slice:** one foundation course of about 10 lessons and 3 videos. This is shippable on its own with no sandbox.
3. **Judge v1:** one language (Node/TypeScript), about 5 challenges, the queue, and the sandbox.
4. **Python track** on the same judge, reusing the challenge spec.
5. **Payments and the subscription split.**
6. Widen content; consider more languages and the managed-runner swap.

## 8. Left to the builder
- Exact sandbox technology (plain Docker with hardening vs gVisor), chosen when the judge is built.
- The payment providers, chosen at step 5. **Decided by owner:** USD is the primary currency; learners in Bangladesh pay in BDT (Taka). Two payment paths are needed: an international card provider for USD and a local gateway/mobile-banking option for BDT. Availability for a Bangladesh-based seller must be verified then.
- Video hosting choice.
- **Decided by owner:** everything is recreated from scratch. The existing scaffold (apps, schema, config) is deleted and rebuilt; only the repo and git history remain. The stack choices (Next.js, Express, Drizzle, Postgres, Redis) are the assistant's proposal.

## 9. Open questions for the owner
None blocking. Payment provider eligibility for a Bangladesh-based seller is to be researched at step 5.

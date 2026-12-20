# Intermediate and advanced track lessons: design

## Why
Learners who finish the 17 track lessons have nowhere to go next. The owner wants intermediate and advanced backend lessons, written lean: steps, terminal commands and code, not essays. They turned down a Wikipedia-style reference section on 2026-12-20.

## Goals
- Add Section 7 "Intermediate" and Section 8 "Advanced" to the end of the existing track, in both Node.js and Python.
- Each lesson continues the notes API the learner built in lessons 1–17.
- Lean format: little prose, numbered steps, every step a command or a short code block.

## Non-goals
- No new course type, no wiki and no Foundations changes, apart from the copy that counts lessons.
- No new Lab challenges in this work. Lessons may link to existing ones only.
- No reordering of lessons 1–17. Their slugs and saved progress stay as they are.

## Anti-goals
- Long explanations. If a step needs more than two sentences, it is too big.
- Code that only works in one language. Every `<Code node>` block has a matching `<Code python>` block.

## Approaches considered
1. **Two new sections at the end of the track (chosen by the owner).** This reuses the track pages, the language switch, progress, quizzes and Lab links. Appending after lesson 17 avoids renumbering. The cost is raising the section limit from 6 to 8 in three places.
2. **A separate Intermediate/Advanced course.** It would need new pages, loaders and progress keys that duplicate the track. Rejected.
3. **Node-only quick guides.** These break the promise of the same lessons in both languages. Rejected.

## Lesson format
Every lesson has frontmatter (slug, order, section, title, summary, estimatedMinutes, quiz with 2–4 questions), then:
1. `**Goal:**` one line saying what you'll build.
2. `## Steps`: a numbered list. Each step has a sentence or two, then a terminal command or a `<Code node>`/`<Code python>` pair.
3. `## Check it works`: `curl` commands (or one command) with the output you should see.
4. `## Try it`: 2–4 short tasks. The heading is required by the content test.

Lessons may skip writing tests when the topic is infrastructure (Docker, CI, deploys).

## Topics
Section 7, Intermediate (orders 18–28):
18 Run your API in Docker (the API plus Redis in compose; the database stays on Neon) ·
19 Database migrations ·
20 Caching with Redis ·
21 Rate limiting ·
22 File uploads ·
23 Background jobs and queues ·
24 Calling other APIs (timeouts and retries) ·
25 Receiving webhooks (signature checks) ·
26 API docs with OpenAPI ·
27 CI with GitHub Actions ·
28 Full-text search in Postgres

Section 8, Advanced (orders 29–39):
29 Transactions and locking ·
30 Slow queries and indexes ·
31 Idempotency keys ·
32 Real-time with WebSockets ·
33 Logs, metrics and tracing ·
34 Security hardening (CORS, headers, CSRF) ·
35 Sign in with Google (OAuth) ·
36 Graceful shutdown and health checks ·
37 Zero-downtime deploys ·
38 Scaling out (stateless servers, load balancers) ·
39 Event-driven design (publish and subscribe)

## Code changes outside content
- Allow sections 7 and 8: the zod union in `packages/shared/src/track.ts`, `SECTION_KEYS` in `apps/web/src/lib/trackCourse.ts`, `SECTIONS` in `TrackSections.tsx`, and the `track.section7`/`track.section8` strings in `en.json`.
- Update the copy that says "17 lessons": `track.chooseLead`, the `00-welcome` lesson and any test that pins the count.

## Delivery
Two pull requests: Section 7 first, then Section 8.

## Calls left to the builder (marked as Claude's)
- Libraries: Redis via `redis` (Node) and `redis` (Python); background jobs via a hand-written worker on a Redis list in both languages (RQ workers do not run on Windows; BullMQ and Celery are named as the production choice); WebSockets via `ws` (Node) and FastAPI's built-in WebSocket support (Python); OpenAPI via `zod-to-openapi` or a hand-written spec (Node) and FastAPI's built-in docs (Python).
- Uploads are saved to local disk, with a note on moving to object storage.
- Exact quiz questions, wording and estimated minutes.

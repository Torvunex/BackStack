import type { Challenge } from "../schema.ts";

export const validateInput: Challenge = {
  slug: "03-validate-input",
  version: 1,
  title: "Validate input",
  lesson: { slug: "07-status-codes-and-errors", title: "Status codes and errors done right" },
  help: "hints",
  summary:
    'POST /todos takes a JSON body with a title. A good title like "Buy milk" is accepted and comes back with a numeric id. An empty title, a missing title, a title that is too long and a body that is not valid JSON are all answered with 400 (or 422) and a JSON error. The empty title must come back as {"error": "..."}.',
  needsDatabase: false,
  hints: [
    "Lesson 06 checks the body with a schema (zod in Node, a pydantic model in Python, a struct and your own checks in Go). If the check fails, answer 400 and do not create anything.",
    'Set a minimum length on the title, so "" is refused, and a maximum of 200 characters, so a very long title is refused too.',
    'A body that is not valid JSON must also answer 400. In Express the JSON parser throws a SyntaxError, so catch it in your error handler. In FastAPI, add a handler for RequestValidationError (lesson 06) that answers 400 with {"error": "..."}. In Go, answer 400 when decoding the body returns an error.',
  ],
  steps: [
    {
      kind: "http",
      name: "A good title is accepted",
      request: { method: "POST", path: "/todos", body: { title: "Buy milk" } },
      expect: {
        status: [200, 201],
        body: [
          { path: "title", equals: "Buy milk" },
          { path: "id", type: "number" },
        ],
      },
    },
    {
      kind: "http",
      name: "An empty title is refused with an error message",
      request: { method: "POST", path: "/todos", body: { title: "" } },
      expect: { status: [400, 422], body: [{ path: "error", type: "string" }] },
    },
    {
      kind: "http",
      name: "A missing title is refused",
      request: { method: "POST", path: "/todos", body: {} },
      expect: { status: [400, 422] },
    },
    {
      kind: "http",
      name: "A title that is too long is refused",
      request: { method: "POST", path: "/todos", body: { title: "x".repeat(201) } },
      expect: { status: [400, 422] },
    },
    {
      kind: "http",
      name: "A body that is not valid JSON is refused",
      request: { method: "POST", path: "/todos", rawBody: '{"title":' },
      expect: { status: [400, 422] },
    },
  ],
};

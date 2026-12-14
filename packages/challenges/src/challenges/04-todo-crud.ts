import type { Challenge } from "../schema.ts";

export const todoCrud: Challenge = {
  slug: "04-todo-crud",
  version: 1,
  title: "Todo CRUD",
  lesson: { slug: "07-status-codes-and-errors", title: "Status codes and errors done right" },
  help: "hints",
  summary:
    "Build the todo API from lesson 07, and start with an empty list, as in lessons 06 and 07. Create answers 201, delete answers 204 with an empty body, a todo that does not exist answers 404, and a title that another todo already has (ignoring upper and lower case) answers 409. GET /todos can be filtered with ?done=true, and an unknown path answers 404.",
  needsDatabase: false,
  hints: [
    "Keep the todos in an array and give each new one the next id. Return { id, title, done: false } from POST /todos with status 201.",
    'Compare titles in lowercase before you create or rename a todo, so "Buy milk" and "buy MILK" clash. Answer 409 when they do.',
    "Write one helper that finds a todo by id and answers 404 when it is missing, and use it in GET, PATCH and DELETE. Put a catch-all 404 after your routes for unknown paths.",
  ],
  steps: [
    {
      kind: "http",
      name: "POST /todos creates a todo with 201",
      request: { method: "POST", path: "/todos", body: { title: "Buy milk" } },
      expect: {
        status: 201,
        body: [
          { path: "title", equals: "Buy milk" },
          { path: "done", equals: false },
        ],
      },
      save: { id: "id" },
    },
    {
      kind: "http",
      name: "The same title in other letters answers 409",
      request: { method: "POST", path: "/todos", body: { title: "buy MILK" } },
      expect: { status: 409 },
    },
    {
      kind: "http",
      name: "GET /todos lists the todo",
      request: { method: "GET", path: "/todos" },
      expect: {
        status: 200,
        body: [
          { path: "", type: "array" },
          { path: "0.title", equals: "Buy milk" },
        ],
      },
    },
    {
      kind: "http",
      name: "GET /todos/:id finds the todo",
      request: { method: "GET", path: "/todos/{{id}}" },
      expect: { status: 200 },
    },
    {
      kind: "http",
      name: "PATCH /todos/:id marks it done",
      request: { method: "PATCH", path: "/todos/{{id}}", body: { done: true } },
      expect: { status: 200, body: [{ path: "done", equals: true }] },
    },
    {
      kind: "http",
      name: "GET /todos?done=true lists only done todos",
      request: { method: "GET", path: "/todos?done=true" },
      expect: { status: 200, body: [{ path: "", length: 1 }] },
    },
    {
      kind: "http",
      name: "A todo that does not exist answers 404",
      request: { method: "GET", path: "/todos/999999" },
      expect: { status: 404 },
    },
    {
      kind: "http",
      name: "DELETE /todos/:id answers 204 with no body",
      request: { method: "DELETE", path: "/todos/{{id}}" },
      expect: { status: 204, emptyBody: true },
    },
    {
      kind: "http",
      name: "A deleted todo answers 404",
      request: { method: "GET", path: "/todos/{{id}}" },
      expect: { status: 404 },
    },
    {
      kind: "http",
      name: "An unknown path answers 404",
      request: { method: "GET", path: "/no-such-path-{{rand}}" },
      expect: { status: 404 },
    },
  ],
};

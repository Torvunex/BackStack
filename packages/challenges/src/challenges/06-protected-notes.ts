import type { Challenge } from "../schema.ts";
import { GUARD_MESSAGE } from "./05-persist-notes.ts";

export const protectedNotes: Challenge = {
  slug: "06-protected-notes",
  version: 1,
  title: "Protected notes",
  lesson: { slug: "11-sign-in-and-protecting-routes", title: "Sign-in and protecting routes" },
  help: "own",
  summary:
    "Build the sign-in system from lessons 10 and 11 with the tables from lesson 09 (users, notes and sessions; the checker creates them in the Lab database from DATABASE_URL). POST /signup with email, password and name answers 201, and the same email again answers 409. POST /login answers 200 with a token, and 401 for a wrong password. /notes needs the header Authorization: Bearer <token>: without it, or with a token that is not real, it answers 401. A signed-in user creates notes with POST /notes (201) and lists only their own with GET /notes. Another user's note answers 404 on GET /notes/:id.",
  needsDatabase: true,
  setupSql: `create table users (
  id serial primary key,
  email text not null unique,
  password_hash text not null,
  name text not null
);
create table notes (
  id serial primary key,
  user_id integer not null references users (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create table sessions (
  token_hash text primary key,
  user_id integer not null references users (id) on delete cascade,
  expires_at timestamptz not null
);`,
  steps: [
    {
      kind: "http",
      name: "POST /signup creates the first user",
      request: {
        method: "POST",
        path: "/signup",
        body: { email: "asha-{{rand}}@example.com", password: "correct-horse-1", name: "Asha" },
      },
      expect: { status: 201 },
    },
    {
      kind: "http",
      name: "The same email again answers 409",
      request: {
        method: "POST",
        path: "/signup",
        body: { email: "asha-{{rand}}@example.com", password: "correct-horse-1", name: "Asha" },
      },
      expect: { status: 409 },
    },
    {
      kind: "http",
      name: "A wrong password answers 401",
      request: { method: "POST", path: "/login", body: { email: "asha-{{rand}}@example.com", password: "not-the-password" } },
      expect: { status: 401 },
    },
    {
      kind: "http",
      name: "POST /login answers 200 with a token",
      request: { method: "POST", path: "/login", body: { email: "asha-{{rand}}@example.com", password: "correct-horse-1" } },
      expect: { status: 200, body: [{ path: "token", type: "string" }] },
      save: { token: "token" },
    },
    {
      kind: "http",
      name: "POST /notes with the token answers 201",
      request: {
        method: "POST",
        path: "/notes",
        headers: { Authorization: "Bearer {{token}}" },
        body: { text: "lab-check-{{rand}}" },
      },
      expect: { status: 201 },
      save: { noteId: "id" },
    },
    {
      kind: "sql",
      name: "Your server saves to the Lab database",
      sql: "select 1 from notes where text = $1",
      params: ["lab-check-{{rand}}"],
      expectRows: 1,
      failMessage: GUARD_MESSAGE,
    },
    {
      kind: "http",
      name: "GET /notes without a header answers 401",
      request: { method: "GET", path: "/notes" },
      expect: { status: 401 },
    },
    {
      kind: "http",
      name: "GET /notes with a token that is not real answers 401",
      request: { method: "GET", path: "/notes", headers: { Authorization: "Bearer nonsense" } },
      expect: { status: 401 },
    },
    {
      kind: "http",
      name: "A second user signs up",
      request: {
        method: "POST",
        path: "/signup",
        body: { email: "ben-{{rand}}@example.com", password: "correct-horse-2", name: "Ben" },
      },
      expect: { status: 201 },
    },
    {
      kind: "http",
      name: "The second user logs in",
      request: { method: "POST", path: "/login", body: { email: "ben-{{rand}}@example.com", password: "correct-horse-2" } },
      expect: { status: 200, body: [{ path: "token", type: "string" }] },
      save: { token2: "token" },
    },
    {
      kind: "http",
      name: "Another user's note answers 404",
      request: { method: "GET", path: "/notes/{{noteId}}", headers: { Authorization: "Bearer {{token2}}" } },
      expect: { status: 404 },
    },
    {
      kind: "http",
      name: "The second user sees none of the first user's notes",
      request: { method: "GET", path: "/notes", headers: { Authorization: "Bearer {{token2}}" } },
      expect: { status: 200, body: [{ path: "", length: 0 }] },
    },
  ],
};

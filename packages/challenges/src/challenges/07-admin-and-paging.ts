import type { Challenge } from "../schema.ts";
import { GUARD_MESSAGE } from "./05-persist-notes.ts";

export const adminAndPaging: Challenge = {
  slug: "07-admin-and-paging",
  version: 1,
  title: "Admin and paging",
  lesson: { slug: "17-password-reset-and-change", title: "Password reset and change" },
  help: "own",
  summary:
    "Extend the notes API with lessons 14 and 15, on the tables from lessons 9, 15 and 17 (users with a role, notes with created_at, sessions and password_resets; the checker creates them in the Lab database from DATABASE_URL). GET /notes takes limit, cursor and sort and answers { items, next }: the notes in the order they were created, limit at a time, with next set to null on the last page. A sort that is not allowed answers 400. GET /admin/users answers 401 without a token, 403 for a normal user, and 200 with a list of users (id, email, name, role) for an admin.",
  needsDatabase: true,
  setupSql: `create table users (
  id serial primary key,
  email text not null unique,
  password_hash text not null,
  name text not null,
  role text not null default 'user' check (role in ('user', 'admin'))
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
);
create table password_resets (
  id serial primary key,
  user_id integer not null references users (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);`,
  steps: [
    {
      kind: "http",
      name: "POST /signup creates a user",
      request: {
        method: "POST",
        path: "/signup",
        body: { email: "asha-{{rand}}@example.com", password: "correct-horse-1", name: "Asha" },
      },
      expect: { status: 201 },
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
      name: "POST /notes saves n1",
      request: { method: "POST", path: "/notes", headers: { Authorization: "Bearer {{token}}" }, body: { text: "n1" } },
      expect: { status: 201 },
    },
    {
      kind: "http",
      name: "POST /notes saves n2",
      request: { method: "POST", path: "/notes", headers: { Authorization: "Bearer {{token}}" }, body: { text: "n2" } },
      expect: { status: 201 },
    },
    {
      kind: "http",
      name: "POST /notes saves n3",
      request: { method: "POST", path: "/notes", headers: { Authorization: "Bearer {{token}}" }, body: { text: "n3" } },
      expect: { status: 201 },
    },
    {
      kind: "http",
      name: "POST /notes saves n4",
      request: { method: "POST", path: "/notes", headers: { Authorization: "Bearer {{token}}" }, body: { text: "n4" } },
      expect: { status: 201 },
    },
    {
      kind: "http",
      name: "POST /notes saves n5",
      request: { method: "POST", path: "/notes", headers: { Authorization: "Bearer {{token}}" }, body: { text: "n5" } },
      expect: { status: 201 },
    },
    {
      kind: "sql",
      name: "Your server saves to the Lab database",
      sql: "select 1 from notes where text = $1",
      params: ["n1"],
      expectRows: 1,
      failMessage: GUARD_MESSAGE,
    },
    {
      kind: "http",
      name: "GET /notes?limit=2 answers the first page",
      request: { method: "GET", path: "/notes?limit=2", headers: { Authorization: "Bearer {{token}}" } },
      expect: {
        status: 200,
        body: [
          { path: "items", length: 2 },
          { path: "items", pluck: "text", equals: ["n1", "n2"] },
          { path: "next", type: "string" },
        ],
      },
      save: { next: "next" },
    },
    {
      kind: "http",
      name: "The next cursor answers the second page",
      request: { method: "GET", path: "/notes?limit=2&cursor={{next}}", headers: { Authorization: "Bearer {{token}}" } },
      expect: {
        status: 200,
        body: [
          { path: "items", pluck: "text", equals: ["n3","n4"] },
          { path: "next", type: "string" },
        ],
      },
      save: { next: "next" },
    },
    {
      kind: "http",
      name: "The last cursor answers the last page, with next null",
      request: { method: "GET", path: "/notes?limit=2&cursor={{next}}", headers: { Authorization: "Bearer {{token}}" } },
      expect: {
        status: 200,
        body: [
          { path: "items", pluck: "text", equals: ["n5"] },
          { path: "next", type: "null" },
        ],
      },
    },
    {
      kind: "http",
      name: "A sort that is not allowed is refused",
      request: { method: "GET", path: "/notes?sort=password", headers: { Authorization: "Bearer {{token}}" } },
      expect: { status: [400, 422] },
    },
    {
      kind: "http",
      name: "GET /admin/users without a token answers 401",
      request: { method: "GET", path: "/admin/users" },
      expect: { status: 401 },
    },
    {
      kind: "http",
      name: "GET /admin/users for a normal user answers 403",
      request: { method: "GET", path: "/admin/users", headers: { Authorization: "Bearer {{token}}" } },
      expect: { status: 403 },
    },
    {
      kind: "sql",
      name: "The checker makes the user an admin",
      sql: "update users set role = 'admin' where email = $1",
      params: ["asha-{{rand}}@example.com"],
    },
    {
      kind: "http",
      name: "GET /admin/users for an admin lists the users",
      request: { method: "GET", path: "/admin/users", headers: { Authorization: "Bearer {{token}}" } },
      expect: {
        status: 200,
        body: [
          { path: "", type: "array" },
          { path: "0.role", equals: "admin" },
        ],
      },
    },
  ],
};

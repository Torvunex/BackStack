import type { Challenge } from "../schema.ts";

export const GUARD_MESSAGE =
  "Your server is saving to a different database than LAB_DATABASE_URL. Check for load_dotenv(override=True) or a database address written in the code.";

export const persistNotes: Challenge = {
  slug: "05-persist-notes",
  version: 1,
  title: "Persist notes",
  lesson: { slug: "09-designing-your-tables", title: "Designing your tables" },
  help: "hints",
  summary:
    "Build the notes API from lesson 08 on a real database. Your server reads its database address from DATABASE_URL. The checker starts it with DATABASE_URL set to the Lab database and creates the table for you: notes (id serial primary key, text text not null). POST /notes with a text answers 201 with the new note, an empty text answers 400, GET /notes lists the notes oldest first, and GET /health answers 200.",
  needsDatabase: true,
  setupSql: "create table notes (id serial primary key, text text not null);",
  hints: [
    "Read the address with process.env.DATABASE_URL (os.environ in Python, os.Getenv in Go) and stop with a clear message when it is missing. Do not write the address in your code.",
    "Use a placeholder for the text: insert into notes (text) values ($1) returning id, text (Node and Go use $1, Python uses %s). Never glue the text into the SQL.",
    "Do not create the table in your server. The checker makes it. Answer 400 when the text is empty, and list the notes with order by id.",
  ],
  steps: [
    {
      kind: "http",
      name: "POST /notes saves a note",
      request: { method: "POST", path: "/notes", body: { text: "lab-check-{{rand}}" } },
      expect: { status: 201 },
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
      name: "POST /notes answers 201 with the new note",
      request: { method: "POST", path: "/notes", body: { text: "buy rice" } },
      expect: {
        status: 201,
        body: [
          { path: "text", equals: "buy rice" },
          { path: "id", type: "number" },
        ],
      },
    },
    {
      kind: "http",
      name: "An empty text is refused",
      request: { method: "POST", path: "/notes", body: { text: "" } },
      expect: { status: [400, 422] },
    },
    {
      kind: "http",
      name: "GET /notes lists the notes, oldest first",
      request: { method: "GET", path: "/notes" },
      expect: {
        status: 200,
        body: [
          { path: "", type: "array" },
          { path: "1.text", equals: "buy rice" },
        ],
      },
    },
    {
      kind: "http",
      name: "GET /health answers 200",
      request: { method: "GET", path: "/health" },
      expect: { status: 200 },
    },
  ],
};

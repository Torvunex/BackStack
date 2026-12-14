import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { DatabaseError, Pool } from "pg";
import { z } from "zod";

type User = { id: number; email: string; name: string };
type Note = { id: number; text: string };

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set. Put it in your .env file.");
}

const pool = new Pool({ connectionString: databaseUrl });

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "must be an email address");

const signupSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(200),
  name: z.string().trim().min(1).max(100),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

const createNoteSchema = z.object({
  text: z.string().trim().min(1).max(500),
});

function describeProblem(error: z.ZodError): string {
  const issue = error.issues[0];
  const where = issue.path.join(".");
  return where ? `${where}: ${issue.message}` : issue.message;
}

function parseId(idText: string): number {
  const id = Number(idText);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(400, "id must be a whole number from 1 to 2147483647");
  }
  return id;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function requireLogin(req: Request, res: Response, next: NextFunction) {
  const header = req.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  const result = await pool.query<{ user_id: number }>(
    "select user_id from sessions where token_hash = $1 and expires_at > now()",
    [hashToken(token)],
  );
  if (token === "" || result.rows.length === 0) {
    throw new HttpError(401, "Missing or invalid token");
  }
  res.locals.userId = result.rows[0].user_id;
  next();
}

type NoteRow = { id: number; text: string; created_at: Date };
type ListedRow = NoteRow & { created_us: string };

const MAX_CURSOR_TIME = 4102444800000000; // the year 2100, in microseconds

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(300).optional(),
  q: z.string().min(1).max(100).optional(),
  sort: z.enum(["created_at", "-created_at"]).default("created_at"),
});

const cursorSchema = z.object({
  t: z.number().int().min(0).max(MAX_CURSOR_TIME),
  i: z.number().int().min(1).max(2147483647),
});

function encodeCursor(row: ListedRow): string {
  const data = { t: Number(row.created_us), i: row.id };
  return Buffer.from(JSON.stringify(data)).toString("base64url");
}

function decodeCursor(cursor: string): { t: number; i: number } {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  } catch {
    throw new HttpError(400, "cursor is not valid");
  }
}

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

function toNote(row: NoteRow): Note {
  return { id: row.id, text: row.text };
}

async function listNotes(userId: number, rawQuery: unknown) {
  const { limit, cursor, q, sort } = listQuerySchema.parse(rawQuery);
  const descending = sort === "-created_at";
  const params: unknown[] = [userId];
  let where = "user_id = $1";
  if (q !== undefined) {
    params.push(escapeLike(q));
    where += ` and text ilike '%' || $${params.length} || '%'`;
  }
  if (cursor !== undefined) {
    const after = decodeCursor(cursor);
    params.push(after.t, after.i);
    const compare = descending ? "<" : ">";
    where +=
      ` and (created_at, id) ${compare}` +
      ` (timestamptz 'epoch' + $${params.length - 1}::bigint * interval '1 microsecond', $${params.length})`;
  }
  params.push(limit + 1);
  const order = descending ? "created_at desc, id desc" : "created_at, id";
  const result = await pool.query<ListedRow>(
    `select id, text, created_at, (extract(epoch from created_at) * 1000000)::bigint as created_us
     from notes where ${where} order by ${order} limit $${params.length}`,
    params,
  );
  const hasMore = result.rows.length > limit;
  const rows = result.rows.slice(0, limit);
  const next = hasMore ? encodeCursor(rows[rows.length - 1]) : null;
  return { rows, next };
}

function requireRole(role: "admin") {
  return async (_req: Request, res: Response, next: NextFunction) => {
    const result = await pool.query<{ role: string }>("select role from users where id = $1", [res.locals.userId]);
    if (result.rows[0]?.role !== role) {
      throw new HttpError(403, "You are not allowed to do this");
    }
    next();
  };
}

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/signup", async (req, res) => {
  const { email, password, name } = signupSchema.parse(req.body);
  const passwordHash = await argon2.hash(password);
  try {
    const result = await pool.query<User>(
      "insert into users (email, password_hash, name) values ($1, $2, $3) returning id, email, name",
      [email, passwordHash, name],
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "23505") {
      throw new HttpError(409, "An account with this email already exists");
    }
    throw error;
  }
});

app.post("/login", async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const found = await pool.query<{ id: number; password_hash: string }>(
    "select id, password_hash from users where email = $1",
    [email],
  );
  const user = found.rows[0];
  if (!user || !(await argon2.verify(user.password_hash, password))) {
    throw new HttpError(401, "Wrong email or password");
  }
  const token = randomBytes(32).toString("hex");
  await pool.query(
    "insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '30 days')",
    [hashToken(token), user.id],
  );
  res.json({ token });
});

app.use("/notes", requireLogin);

app.get("/notes", async (req, res) => {
  const page = await listNotes(res.locals.userId, req.query);
  res.json({ items: page.rows.map(toNote), next: page.next });
});

app.post("/notes", async (req, res) => {
  const userId: number = res.locals.userId;
  const { text } = createNoteSchema.parse(req.body);
  const result = await pool.query<Note>(
    "insert into notes (user_id, text) values ($1, $2) returning id, text",
    [userId, text],
  );
  res.status(201).json(result.rows[0]);
});

app.get("/notes/:id", async (req, res) => {
  const userId: number = res.locals.userId;
  const id = parseId(req.params.id);
  const result = await pool.query<Note>(
    "select id, text from notes where id = $1 and user_id = $2",
    [id, userId],
  );
  if (result.rows.length === 0) {
    throw new HttpError(404, "Note not found");
  }
  res.json(result.rows[0]);
});

app.get("/admin/users", requireLogin, requireRole("admin"), async (_req, res) => {
  const result = await pool.query("select id, email, name, role from users order by id");
  res.json(result.rows);
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not Found" });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: describeProblem(error) });
    return;
  }
  if (error instanceof SyntaxError) {
    res.status(400).json({ error: "Request body is not valid JSON" });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "Internal Server Error" });
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

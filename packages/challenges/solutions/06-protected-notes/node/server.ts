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

app.get("/notes", async (_req, res) => {
  const userId: number = res.locals.userId;
  const result = await pool.query<Note>(
    "select id, text from notes where user_id = $1 order by id",
    [userId],
  );
  res.json(result.rows);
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

import express from "express";
import type { NextFunction, Request, Response } from "express";
import { Pool } from "pg";
import { z } from "zod";

type Note = { id: number; text: string };

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is not set. Put it in your .env file.");
}

const pool = new Pool({ connectionString: databaseUrl });

const createNoteSchema = z.object({
  text: z.string().trim().min(1).max(500),
});

function describeProblem(error: z.ZodError): string {
  const issue = error.issues[0];
  const where = issue.path.join(".");
  return where ? `${where}: ${issue.message}` : issue.message;
}

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/notes", async (_req, res) => {
  const result = await pool.query<Note>("select id, text from notes order by id");
  res.json(result.rows);
});

app.post("/notes", async (req, res) => {
  const { text } = createNoteSchema.parse(req.body);
  const result = await pool.query<Note>(
    "insert into notes (text) values ($1) returning id, text",
    [text],
  );
  res.status(201).json(result.rows[0]);
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not Found" });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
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

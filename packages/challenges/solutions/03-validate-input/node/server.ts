import express from "express";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

type Todo = { id: number; title: string; done: boolean };

const todos: Todo[] = [];
let nextId = 1;

const createTodoSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/todos", (req, res) => {
  const { title } = createTodoSchema.parse(req.body);
  const todo: Todo = { id: nextId, title, done: false };
  nextId += 1;
  todos.push(todo);
  res.status(201).json(todo);
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    const where = issue.path.join(".");
    res.status(400).json({ error: where ? `${where}: ${issue.message}` : issue.message });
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

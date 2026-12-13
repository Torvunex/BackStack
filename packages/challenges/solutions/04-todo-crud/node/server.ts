import express from "express";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

type Todo = { id: number; title: string; done: boolean };

const todos: Todo[] = [];
let nextId = 1;

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const titleSchema = z.string().trim().min(1).max(200);

const createTodoSchema = z.object({
  title: titleSchema,
});

const updateTodoSchema = z.object({
  title: titleSchema.optional(),
  done: z.boolean().optional(),
});

function describeProblem(error: z.ZodError): string {
  const issue = error.issues[0];
  const where = issue.path.join(".");
  return where ? `${where}: ${issue.message}` : issue.message;
}

function parseId(idText: string): number {
  const id = Number(idText);
  if (!Number.isInteger(id)) {
    throw new HttpError(400, "id must be a whole number");
  }
  return id;
}

function getTodo(id: number): Todo {
  const todo = todos.find((item) => item.id === id);
  if (!todo) {
    throw new HttpError(404, "Todo not found");
  }
  return todo;
}

function ensureTitleFree(title: string, ignoreId: number | null = null): void {
  const taken = todos.some(
    (todo) => todo.id !== ignoreId && todo.title.toLowerCase() === title.toLowerCase(),
  );
  if (taken) {
    throw new HttpError(409, "A todo with this title already exists");
  }
}

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/todos", (req, res) => {
  const done = req.query.done;
  if (done === undefined) {
    res.json(todos);
    return;
  }
  if (done !== "true" && done !== "false") {
    throw new HttpError(400, "done must be true or false");
  }
  res.json(todos.filter((todo) => todo.done === (done === "true")));
});

app.get("/todos/:id", (req, res) => {
  const id = parseId(req.params.id);
  res.json(getTodo(id));
});

app.post("/todos", (req, res) => {
  const { title } = createTodoSchema.parse(req.body);
  ensureTitleFree(title);
  const todo: Todo = { id: nextId, title, done: false };
  nextId += 1;
  todos.push(todo);
  res.status(201).json(todo);
});

app.patch("/todos/:id", (req, res) => {
  const id = parseId(req.params.id);
  const changes = updateTodoSchema.parse(req.body);
  const todo = getTodo(id);
  if (changes.title !== undefined) {
    ensureTitleFree(changes.title, todo.id);
    todo.title = changes.title;
  }
  if (changes.done !== undefined) {
    todo.done = changes.done;
  }
  res.json(todo);
});

app.delete("/todos/:id", (req, res) => {
  const id = parseId(req.params.id);
  const todo = getTodo(id);
  todos.splice(todos.indexOf(todo), 1);
  res.status(204).end();
});

app.use(() => {
  throw new HttpError(404, "Not Found");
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

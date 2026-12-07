import type { LessonMeta } from "@backstack/shared";
import type { Session } from "./access";
import { nextUp } from "./course";
import type { Progress } from "./session";

export interface HeroAction {
  key: string;
  params?: Record<string, string>;
  href: string;
}

/** The hero's one primary button: sign up, continue, review, or (when we cannot tell) start. */
export function heroAction(session: Session, progress: Progress | null, lessons: LessonMeta[]): HeroAction {
  if (session.status === "signedOut") return { key: "home.getStarted", href: `/register?next=${encodeURIComponent("/learn")}` };
  if (session.status === "unknown" || !progress) return { key: "home.start", href: "/learn" };
  const next = nextUp(lessons, progress.completed, progress.skipped);
  if (!next) return { key: "home.review", href: "/learn" };
  return { key: "sidebar.continue", params: { title: next.title.en }, href: `/learn/${next.slug}` };
}

/** "Curious? Start anywhere." links: a surprising question and the lesson that answers it. */
export const CURIOUS: { text: string; tag: string; slug: string }[] = [
  { text: "Why passwords are never stored", tag: "Authentication", slug: "08-authentication-and-sessions" },
  { text: "What a 404 really means", tag: "Status codes", slug: "04-status-codes-and-headers" },
  { text: 'How "remember me" works', tag: "Sessions", slug: "08-authentication-and-sessions" },
  { text: "Why the second visit is faster", tag: "Caching", slug: "09-caching-basics" },
  { text: "What an API really is", tag: "REST APIs", slug: "05-rest-apis" },
  { text: "How a server sleeps and wakes", tag: "Deploying", slug: "10-deploying-a-backend" },
  { text: "What JSON looks like", tag: "JSON", slug: "06-json" },
  { text: "What happens when you type a web address", tag: "The internet", slug: "01-how-the-internet-works" },
];

/** The hero's typing window. Decorative, plain text, and free of anything secret. */
export const SNIPPETS: { file: string; tab: string; code: string }[] = [
  {
    file: "auth/login.ts",
    tab: "Login",
    code: `router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await findUserByEmail(email);
  if (!user || !(await checkPassword(user.hash, password))) {
    return res.status(401).json({ error: "Wrong email or password" });
  }
  const token = await createSession(user.id);
  res.cookie("session", token, { httpOnly: true, sameSite: "lax" });
  res.json({ id: user.id, name: user.name });
});`,
  },
  {
    file: "auth/password.ts",
    tab: "Password",
    code: `import argon2 from "argon2";

// Never store the password itself, only a slow, salted hash.
export function hashPassword(plain: string) {
  return argon2.hash(plain, { type: argon2.argon2id });
}

export function checkPassword(hash: string, plain: string) {
  return argon2.verify(hash, plain);
}`,
  },
  {
    file: "db/index.ts",
    tab: "Database",
    code: `import { Pool } from "pg";

// The address and secret live outside the code.
export const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

export const notesFor = (userId: string) =>
  db.query("SELECT id, title FROM notes WHERE user_id = $1", [userId]);`,
  },
  {
    file: "routes/notes.ts",
    tab: "Endpoint",
    code: `router.get("/notes", requireUser, async (req, res) => {
  const { rows } = await notesFor(req.user.id);
  res.json(rows);
});

router.post("/notes", requireUser, async (req, res) => {
  const title = String(req.body.title ?? "").trim();
  if (!title) return res.status(400).json({ error: "A title is needed" });
  const note = await createNote(req.user.id, title);
  res.status(201).json(note);
});`,
  },
];

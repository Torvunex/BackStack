// A small database-backed notes API for challenges 06 and 07, with switchable faults.
//   LEAK=1    GET /notes/:id ignores who owns the note (06).
//   PAGED=1   GET /notes answers { items, next } and GET /admin/users exists (07).
//   REPEAT=1  every page after the first starts with the last note of the page before (07).
// Passwords are stored as they are: this is a test fixture, not a model to copy.
import { randomBytes } from "node:crypto";
import http from "node:http";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const q = (sql, params = []) => pool.query(sql, params).then((r) => r.rows);

async function userFor(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
  if (!m) return undefined;
  return (await q("select user_id from sessions where token_hash = $1 and expires_at > now()", [m[1]]))[0]?.user_id;
}

http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", async () => {
      const send = (status, body) => {
        res.statusCode = status;
        res.end(JSON.stringify(body));
      };
      try {
        const url = new URL(req.url, "http://x");
        const body = raw ? JSON.parse(raw) : {};
        if (url.pathname === "/health") return send(200, { status: "ok" });
        if (url.pathname === "/signup" && req.method === "POST") {
          try {
            const rows = await q("insert into users (email, password_hash, name) values ($1, $2, $3) returning id, email, name", [
              body.email,
              body.password,
              body.name,
            ]);
            return send(201, rows[0]);
          } catch {
            return send(409, { error: "An account with this email already exists" });
          }
        }
        if (url.pathname === "/login" && req.method === "POST") {
          const user = (await q("select id, password_hash from users where email = $1", [body.email]))[0];
          if (!user || user.password_hash !== body.password) return send(401, { error: "Wrong email or password" });
          const token = randomBytes(16).toString("hex");
          await q("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '1 day')", [token, user.id]);
          return send(200, { token });
        }
        const userId = await userFor(req);
        if (url.pathname === "/admin/users" && process.env.PAGED) {
          if (!userId) return send(401, { error: "Missing or invalid token" });
          const me = (await q("select role from users where id = $1", [userId]))[0];
          if (me?.role !== "admin") return send(403, { error: "You are not allowed to do this" });
          return send(200, await q("select id, email, name, role from users order by id"));
        }
        if (!url.pathname.startsWith("/notes")) return send(404, { error: "Not Found" });
        if (!userId) return send(401, { error: "Missing or invalid token" });
        if (url.pathname === "/notes" && req.method === "POST") {
          const rows = await q("insert into notes (user_id, text) values ($1, $2) returning id, text", [userId, body.text]);
          return send(201, rows[0]);
        }
        if (url.pathname === "/notes" && req.method === "GET") {
          const all = await q("select id, text from notes where user_id = $1 order by created_at, id", [userId]);
          if (!process.env.PAGED) return send(200, all);
          const sort = url.searchParams.get("sort");
          if (sort && sort !== "created_at" && sort !== "-created_at") return send(400, { error: "sort is not allowed" });
          const limit = Number(url.searchParams.get("limit") ?? 20);
          const offset = Number(url.searchParams.get("cursor") ?? 0);
          const start = process.env.REPEAT && offset > 0 ? offset - 1 : offset;
          const items = all.slice(start, start + limit);
          return send(200, { items, next: offset + limit < all.length ? String(offset + limit) : null });
        }
        const m = /^\/notes\/(\d+)$/.exec(url.pathname);
        if (m && req.method === "GET") {
          const rows = process.env.LEAK
            ? await q("select id, text from notes where id = $1", [Number(m[1])])
            : await q("select id, text from notes where id = $1 and user_id = $2", [Number(m[1]), userId]);
          return rows[0] ? send(200, rows[0]) : send(404, { error: "Note not found" });
        }
        send(404, { error: "Not Found" });
      } catch (err) {
        send(500, { error: String(err) });
      }
    });
  })
  .listen(Number(process.env.PORT ?? 3000));

// A notes API that ignores DATABASE_URL and saves to the database named by OTHER_DATABASE_URL,
// like a server with a hard-coded address or load_dotenv(override=True).
import http from "node:http";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.OTHER_DATABASE_URL });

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
        if (req.url === "/health") return send(200, { status: "ok" });
        if (req.url === "/notes" && req.method === "POST") {
          const text = String(JSON.parse(raw).text ?? "").trim();
          if (!text) return send(400, { error: "text is required" });
          const r = await pool.query("insert into notes (text) values ($1) returning id, text", [text]);
          return send(201, r.rows[0]);
        }
        if (req.url === "/notes" && req.method === "GET") {
          return send(200, (await pool.query("select id, text from notes order by id")).rows);
        }
        send(404, { error: "Not Found" });
      } catch (err) {
        send(500, { error: String(err) });
      }
    });
  })
  .listen(Number(process.env.PORT ?? 3000));

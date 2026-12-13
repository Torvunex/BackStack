// A todo API with no 409 check. CREATE_STATUS picks the status for create (default 200).
import http from "node:http";

const todos = [];
let nextId = 1;
const createStatus = Number(process.env.CREATE_STATUS ?? 200);

http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const send = (status, body) => {
        res.statusCode = status;
        res.end(body === undefined ? "" : JSON.stringify(body));
      };
      const url = new URL(req.url, "http://x");
      const m = /^\/todos\/(\d+)$/.exec(url.pathname);
      if (url.pathname === "/todos" && req.method === "POST") {
        const todo = { id: nextId++, title: JSON.parse(raw).title, done: false };
        todos.push(todo);
        return send(createStatus, todo);
      }
      if (url.pathname === "/todos" && req.method === "GET") return send(200, todos);
      if (m) {
        const todo = todos.find((t) => t.id === Number(m[1]));
        if (!todo) return send(404, { error: "Todo not found" });
        if (req.method === "GET") return send(200, todo);
        return send(405, { error: "not built" });
      }
      send(404, { error: "Not Found" });
    });
  })
  .listen(Number(process.env.PORT));

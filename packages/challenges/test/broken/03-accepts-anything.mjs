// Accepts every body on POST /todos, even an empty title.
import http from "node:http";

let id = 1;
http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (req.url === "/todos" && req.method === "POST") {
        let title;
        try {
          title = JSON.parse(raw).title;
        } catch {
          /* ignore */
        }
        res.statusCode = 201;
        return res.end(JSON.stringify({ id: id++, title }));
      }
      res.statusCode = 404;
      res.end("{}");
    });
  })
  .listen(Number(process.env.PORT));

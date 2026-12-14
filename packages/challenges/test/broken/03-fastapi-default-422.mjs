// Answers bad bodies with 422, like FastAPI does before lesson 07's handler.
// The empty-title answer also carries an "error" message; FastAPI's own shape is the "detail" list.
import http from "node:http";

let id = 1;
http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      if (req.url === "/todos" && req.method === "POST") {
        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          body = undefined;
        }
        const title = body?.title;
        if (typeof title === "string" && title.length >= 1 && title.length <= 200) {
          res.statusCode = 201;
          return res.end(JSON.stringify({ id: id++, title, done: false }));
        }
        res.statusCode = 422;
        const detail = [{ type: "string_too_short", loc: ["body", "title"], msg: "String should have at least 1 character" }];
        return res.end(JSON.stringify(process.env.WITH_ERROR === "0" ? { detail } : { error: "title: String should have at least 1 character", detail }));
      }
      res.statusCode = 404;
      res.end("{}");
    });
  })
  .listen(Number(process.env.PORT));

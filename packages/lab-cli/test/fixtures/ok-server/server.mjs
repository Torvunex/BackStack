import http from "node:http";

http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    res.end(req.url === "/health" ? '{"status":"ok"}' : "{}");
  })
  .listen(Number(process.env.PORT));

// Answers /health with the wrong body.
import http from "node:http";

http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/health") return res.end('{"status":"up"}');
    res.statusCode = 404;
    res.end("{}");
  })
  .listen(Number(process.env.PORT));

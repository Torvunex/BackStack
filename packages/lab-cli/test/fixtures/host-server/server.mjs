import http from "node:http";

http
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    res.end('{"status":"ok"}');
  })
  .listen(Number(process.env.PORT), process.env.HOST);

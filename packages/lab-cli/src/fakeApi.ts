import http from "node:http";

export type Seen = { method: string; url: string; auth?: string; body: unknown; at: number; repliedAt?: number };

/** A tiny stand-in for the BackStack API, for tests. Never the real one. */
export async function fakeApi(
  opts: { tokenAnswers?: number[]; passStatus?: number; startStatus?: number; runStatus?: number; runDelayMs?: number } = {},
) {
  const seen: Seen[] = [];
  const answers = [...(opts.tokenAnswers ?? [200])];
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : undefined;
      const entry: Seen = { method: req.method!, url: req.url!, ...(req.headers.authorization ? { auth: req.headers.authorization } : {}), body, at: Date.now() };
      seen.push(entry);
      res.on("finish", () => (entry.repliedAt = Date.now()));
      const send = (status: number, json: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(json));
      };
      if (req.url === "/api/v1/lab/link/start" && opts.startStatus && opts.startStatus !== 201) return send(opts.startStatus, { error: "limit" });
      if (req.url === "/api/v1/lab/link/start") return send(201, { deviceCode: "dev-code", userCode: "ABCD2345", expiresAt: "x", interval: 2 });
      if (req.url === "/api/v1/lab/link/token") {
        const status = answers.length > 1 ? answers.shift()! : answers[0]!;
        if (status === 200) return send(200, { token: "tok-123" });
        if (status === 410) return send(410, { error: "This code has expired. Run the command again." });
        return send(202, { status: "pending" });
      }
      if (req.method === "PUT" && req.url?.startsWith("/api/v1/lab/runs/")) {
        const status = opts.runStatus ?? 204;
        const reply = () => (status === 204 ? (res.writeHead(204), res.end()) : send(status, { error: "run route" }));
        return opts.runDelayMs ? void setTimeout(reply, opts.runDelayMs) : reply();
      }
      if (req.url === "/api/v1/lab/passes") {
        const status = opts.passStatus ?? 201;
        return send(status, status >= 400 ? { error: status === 401 ? "no longer linked" : "the server refused this pass" } : { first: status === 201 });
      }
      send(404, {});
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${port}`,
    seen,
    passes: () => seen.filter((s) => s.url === "/api/v1/lab/passes"),
    arrived: (s: Seen) => s.at,
    replied: (s: Seen) => s.repliedAt ?? Infinity,
    runs: () => seen.filter((s) => s.method === "PUT" && s.url.startsWith("/api/v1/lab/runs/")),
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}

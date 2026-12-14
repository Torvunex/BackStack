import http from "node:http";
import { afterEach, expect, it } from "vitest";
import { runChallenge, type Challenge } from "@backstack/challenges";
import { httpTransport } from "./httpTransport.ts";

let server: http.Server | undefined;
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

it("a route that never answers becomes a plain 'no answer' failure", async () => {
  server = http.createServer(() => {}); // never responds
  await new Promise<void>((r) => server!.listen(0, r));
  const port = (server.address() as { port: number }).port;
  const ch: Challenge = {
    slug: "t",
    version: 1,
    title: "T",
    lesson: { slug: "l", title: "L" },
    help: "own",
    summary: "s",
    needsDatabase: false,
    steps: [{ kind: "http", name: "hangs", request: { method: "GET", path: "/slow" }, expect: { status: 200 } }],
  };
  const result = await runChallenge(ch, { http: httpTransport(`http://localhost:${port}`, 200) });
  expect(result.checks[0]!.message).toBe("GET /slow: got no answer within 5 s — does the route send a response?");
  expect(result.checks[0]!.serverFault).toBeUndefined();
});

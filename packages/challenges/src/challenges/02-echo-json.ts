import type { Challenge } from "../schema.ts";

const nodeStarter = [
  'import express from "express";',
  "",
  "const app = express();",
  "const port = Number(process.env.PORT ?? 3000);",
  "",
  "app.use(express.json());",
  "",
  'app.get("/health", (_req, res) => {',
  '  res.json({ status: "ok" });',
  "});",
  "",
  'app.post("/echo", (req, res) => {',
  "  // TODO: send back the JSON body you received",
  "});",
  "",
  "app.listen(port, () => {",
  "  console.log(`Server listening on port ${port}`);",
  "});",
  "",
].join("\n");

const pythonStarter = [
  "import os",
  "",
  "import uvicorn",
  "from fastapi import FastAPI, Request",
  "",
  "app = FastAPI()",
  "",
  "",
  '@app.get("/health")',
  "def health():",
  '    return {"status": "ok"}',
  "",
  "",
  '@app.post("/echo")',
  "async def echo(request: Request):",
  "    # TODO: send back the JSON body you received",
  "    pass",
  "",
  "",
  'if __name__ == "__main__":',
  '    port = int(os.environ.get("PORT", "3000"))',
  '    uvicorn.run(app, host="0.0.0.0", port=port)',
  "",
].join("\n");

export const echoJson: Challenge = {
  slug: "02-echo-json",
  version: 1,
  title: "Echo JSON",
  lesson: { slug: "07-status-codes-and-errors", title: "Status codes and errors done right" },
  help: "starter",
  summary:
    "Read a JSON body and send it straight back. POST /echo answers 200 with exactly the JSON it was given, including lists and nested objects. GET /health must keep working.",
  needsDatabase: false,
  starter: { node: nodeStarter, python: pythonStarter },
  steps: [
    {
      kind: "http",
      name: "POST /echo sends the body back",
      request: {
        method: "POST",
        path: "/echo",
        body: { name: "Asha", tags: ["a", "b"], n: 3, nested: { ok: true } },
      },
      expect: {
        status: 200,
        body: [{ path: "", equals: { name: "Asha", tags: ["a", "b"], n: 3, nested: { ok: true } } }],
      },
    },
    {
      kind: "http",
      name: "GET /health still works",
      request: { method: "GET", path: "/health" },
      expect: { status: 200, body: [{ path: "status", equals: "ok" }] },
    },
  ],
};

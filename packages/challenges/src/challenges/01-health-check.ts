import type { Challenge } from "../schema.ts";

const nodeStarter = [
  'import express from "express";',
  "",
  "const app = express();",
  "const port = Number(process.env.PORT ?? 3000);",
  "",
  'app.get("/health", (_req, res) => {',
  '  // TODO: answer 200 with the JSON {"status":"ok"}',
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
  "from fastapi import FastAPI",
  "",
  "app = FastAPI()",
  "",
  "",
  '@app.get("/health")',
  "def health():",
  '    # TODO: answer 200 with the JSON {"status": "ok"}',
  "    pass",
  "",
  "",
  'if __name__ == "__main__":',
  '    port = int(os.environ.get("PORT", "3000"))',
  '    uvicorn.run(app, host="0.0.0.0", port=port)',
  "",
].join("\n");

export const healthCheck: Challenge = {
  slug: "01-health-check",
  version: 1,
  title: "Health check",
  lesson: { slug: "04-your-first-server", title: "Your first server" },
  help: "starter",
  summary:
    'Build a server with one route. GET /health answers 200 with {"status":"ok"}, and any other path answers 404. Your server must read its port from the PORT environment variable.',
  needsDatabase: false,
  starter: { node: nodeStarter, python: pythonStarter },
  steps: [
    {
      kind: "http",
      name: "GET /health answers 200 with ok",
      request: { method: "GET", path: "/health" },
      expect: { status: 200, body: [{ path: "status", equals: "ok" }] },
    },
    {
      kind: "http",
      name: "An unknown path answers 404",
      request: { method: "GET", path: "/no-such-path-{{rand}}" },
      expect: { status: 404 },
    },
  ],
};

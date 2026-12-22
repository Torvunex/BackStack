import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { jsCode, jsInline, tsToJs } from "./jsFlavor";

/** Syntax errors a JavaScript file would have, including TypeScript-only syntax left behind. */
function jsErrors(code: string): string[] {
  const out = ts.transpileModule(code, { fileName: "check.js", reportDiagnostics: true, compilerOptions: { allowJs: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext } });
  return (out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

describe("the JavaScript check used below", () => {
  it("rejects TypeScript-only syntax", () => {
    expect(jsErrors("const a: number = 1;")).not.toEqual([]);
    expect(jsErrors("const a = 1;")).toEqual([]);
  });
});

describe("tsToJs", () => {
  it("removes annotations, return types, generics and assertions without leaving gaps", () => {
    expect(tsToJs("const port: number = Number(process.env.PORT ?? 3000);\n")).toBe("const port = Number(process.env.PORT ?? 3000);\n");
    expect(tsToJs("function greet(name: string): string {\n  return `Hi ${name}`;\n}\n")).toBe("function greet(name) {\n  return `Hi ${name}`;\n}\n");
    expect(tsToJs("const r = await pool.query<{ id: number; text: string }>(sql);\n")).toBe("const r = await pool.query(sql);\n");
    expect(tsToJs("const body = req.body as Todo;\n")).toBe("const body = req.body;\n");
    expect(tsToJs("send(req.body as Todo);\n")).toBe("send(req.body);\n");
    expect(tsToJs("const id = user!.id;\n")).toBe("const id = user.id;\n");
    expect(tsToJs("function f(a: string, b: number | null = null): void {}\n")).toBe("function f(a, b = null) {}\n");
  });

  it("drops type declarations and type-only imports, keeping one blank line between parts", () => {
    const code = 'import express from "express";\nimport type { Request } from "express";\n\ntype Todo = {\n  id: number;\n  title: string;\n};\n\nconst todos: Todo[] = [];\n';
    expect(tsToJs(code)).toBe('import express from "express";\n\nconst todos = [];\n');
  });

  it("removes type-only names from an import list without leaving a stray comma", () => {
    expect(tsToJs('import { WebSocketServer, type WebSocket } from "ws";\n')).toBe('import { WebSocketServer } from "ws";\n');
    expect(tsToJs('import { type Request, Router } from "express";\n')).toBe('import { Router } from "express";\n');
  });

  it("keeps class fields as plain fields", () => {
    expect(tsToJs("class HttpError extends Error {\n  status: number;\n  constructor(status: number) {\n    super();\n    this.status = status;\n  }\n}\n")).toBe(
      "class HttpError extends Error {\n  status;\n  constructor(status) {\n    super();\n    this.status = status;\n  }\n}\n",
    );
  });

  it("adds .js to relative imports, which Node needs for ES modules", () => {
    expect(tsToJs('import { app } from "./app";\nimport { pool } from "../db.js";\nimport express from "express";\n')).toBe(
      'import { app } from "./app.js";\nimport { pool } from "../db.js";\nimport express from "express";\n',
    );
  });

  it("changes tsx commands quoted in the code", () => {
    expect(tsToJs('throw new Error("Usage: npx tsx --env-file=.env run-sql.ts <file.sql>");\n')).toBe('throw new Error("Usage: node --env-file=.env run-sql.js <file.sql>");\n');
  });

  it("renames .ts files in comments and strings", () => {
    expect(tsToJs('// config.ts: add to the config object\nsetupFiles: ["./test-setup.ts"],\n')).toBe('// config.js: add to the config object\nsetupFiles: ["./test-setup.js"],\n');
  });

  it("converts fragments: object members and a return outside a function", () => {
    expect(tsToJs('// config.ts: inside the config object\nport: Number(process.env.PORT ?? 3000) as number,\n')).toBe('// config.js: inside the config object\nport: Number(process.env.PORT ?? 3000),\n');
    expect(tsToJs("if (bad) {\n  return void res.status(413).json({ error: \"Too big\" });\n}\n")).toBe("if (bad) {\n  return void res.status(413).json({ error: \"Too big\" });\n}\n");
  });

  it("never changes text inside strings that only looks like a type", () => {
    expect(tsToJs('const msg = "id: number";\n')).toBe('const msg = "id: number";\n');
  });
});

describe("jsCode for terminal and config blocks", () => {
  it("runs files with node instead of tsx", () => {
    expect(jsCode("bash", "npx tsx --env-file=.env server.ts\n")).toBe("node --env-file=.env server.js\n");
    expect(jsCode("powershell", "$sig = npx tsx --env-file=.env sign.ts event.json\n")).toBe("$sig = node --env-file=.env sign.js event.json\n");
    expect(jsCode("bash", "npx tsx watch server.ts\n")).toBe("node --watch server.js\n");
    expect(jsCode("dockerfile", 'CMD ["node", "--import", "tsx", "server.ts"]\n')).toBe('CMD ["node", "server.js"]\n');
    expect(jsCode("yaml", '    command: ["node", "--import", "tsx", "worker.ts"]\n      - run: npx tsx --env-file=.env.test migrate.ts\n')).toBe(
      '    command: ["node", "worker.js"]\n      - run: node --env-file=.env.test migrate.js\n',
    );
  });

  it("drops TypeScript-only packages, and the whole install line when nothing is left", () => {
    expect(jsCode("bash", "npm init -y\nnpm install express\nnpm install -D tsx @types/node @types/express\n")).toBe("npm init -y\nnpm pkg set type=module\nnpm install express\n");
    expect(jsCode("bash", "npm install -D vitest supertest @types/supertest\n")).toBe("npm install -D vitest supertest\n");
    expect(jsCode("bash", "npm install --save-dev tsx @types/node @types/express @types/pg\n")).toBe("");
  });

  it("renames .ts files in program output", () => {
    expect(jsCode("text", "    at broken.ts:3:13\n")).toBe("    at broken.js:3:13\n");
  });

  it("hides tsconfig.json: it has no JavaScript counterpart", () => {
    expect(jsCode("json", '{\n  "compilerOptions": { "strict": true }\n}\n')).toBe(null);
  });

  it("leaves blocks with nothing TypeScript-specific unchanged", () => {
    expect(jsCode("bash", "curl http://localhost:3000/health\n")).toBe("curl http://localhost:3000/health\n");
    expect(jsCode("sql", "select 1;\n")).toBe("select 1;\n");
  });
});

describe("jsInline for code in sentences", () => {
  it("renames files and commands", () => {
    expect(jsInline("npx tsx server.ts")).toBe("node server.js");
    expect(jsInline("app.ts")).toBe("app.js");
    expect(jsInline("grep -n \"text\" app.ts")).toBe('grep -n "text" app.js');
    expect(jsInline('import { formatNote } from "./formatting";')).toBe('import { formatNote } from "./formatting.js";');
  });
  it("leaves everything else alone", () => {
    expect(jsInline("main.py")).toBe("main.py");
    // The ES module line belongs in terminal blocks, not in a sentence that names npm init.
    expect(jsInline("npm init -y")).toBe("npm init -y");
    expect(jsInline("@types/pg")).toBe("@types/pg");
  });
});

describe("every Node lesson", () => {
  const root = path.join(__dirname, "../../../../content/tracks");
  const blocks = readdirSync(root).flatMap((dir) =>
    [...readFileSync(path.join(root, dir, "en.mdx"), "utf8").replace(/\r\n/g, "\n").matchAll(/```ts\n([\s\S]*?)```/g)].map((m, i) => ({ name: `${dir} #${i + 1}`, code: m[1]! })),
  );

  it("finds the TypeScript blocks", () => {
    expect(blocks.length).toBeGreaterThan(100);
  });

  it.each(blocks)("$name converts to JavaScript with no TypeScript left", ({ code }) => {
    const js = tsToJs(code);
    // Fragments (an object's members, a return lifted from a handler) are checked wrapped, as they're used.
    const errors = [js, `function f() {\n${js}\n}`, `({\n${js}\n})`].map(jsErrors);
    expect(errors.some((e) => e.length === 0), errors[0]!.join("; ")).toBe(true);
    expect(js).not.toMatch(/\.ts\b/);
  });
});

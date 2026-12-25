import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { detectStart, freePort, startServer, ServerStartError } from "./server.ts";
import { httpTransport } from "./httpTransport.ts";

const fixtures = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "test", "fixtures");
const fixture = (name: string) => path.join(fixtures, name);
const run = (name: string) => `node ${path.join(fixture(name), "server.mjs").replace(/\\/g, "/")}`;

function portIsFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: "127.0.0.1" });
    s.once("connect", () => { s.destroy(); resolve(false); });
    s.once("error", () => resolve(true));
  });
}
async function waitFree(port: number, ms: number) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await portIsFree(port)) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
}
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };

describe("detectStart", () => {
  const files = (list: string[], pkg?: unknown) => ({
    exists: (p: string) => list.some((f) => p.replace(/\\/g, "/").endsWith(`/${f}`)),
    readJson: () => pkg,
  });
  const dir = "/proj";

  it("--start wins", () => {
    const r = detectStart(dir, { start: "node x.js", ...files(["package.json"], { scripts: { start: "a" } }) });
    expect(r).toMatchObject({ command: "node x.js" });
  });
  it("uses the package.json start script", () => {
    expect(detectStart(dir, files(["package.json"], { scripts: { start: "node a" } }))).toMatchObject({ command: "npm start" });
  });
  it("uses server.ts without .env", () => {
    expect(detectStart(dir, files(["server.ts"]))).toMatchObject({ command: "npx tsx server.ts" });
  });
  it("uses server.ts with .env", () => {
    expect(detectStart(dir, files(["server.ts", ".env"]))).toMatchObject({ command: "npx tsx --env-file=.env server.ts" });
  });
  it("uses the .venv python on win32", () => {
    expect(detectStart(dir, { platform: "win32", ...files(["main.py", ".venv"]) })).toMatchObject({ command: ".venv\\Scripts\\python.exe main.py" });
  });
  it("uses the .venv python on linux", () => {
    expect(detectStart(dir, { platform: "linux", ...files(["main.py", ".venv"]) })).toMatchObject({ command: ".venv/bin/python main.py" });
  });
  it("falls back to py on win32 and python3 elsewhere", () => {
    expect(detectStart(dir, { platform: "win32", ...files(["main.py"]) })).toMatchObject({ command: "py main.py" });
    expect(detectStart(dir, { platform: "linux", ...files(["main.py"]) })).toMatchObject({ command: "python3 main.py" });
  });
  it("runs a go.mod folder with go run, and waits for the first download", () => {
    expect(detectStart(dir, files(["go.mod"]))).toMatchObject({ command: "go run .", how: "go.mod", timeoutMs: 120000 });
  });
  it("runs a Cargo.toml folder with cargo run, and waits for the first build", () => {
    expect(detectStart(dir, files(["Cargo.toml"]))).toMatchObject({ command: "cargo run", how: "Cargo.toml", timeoutMs: 300000 });
  });
  it("prefers the package.json start script over go.mod", () => {
    expect(detectStart(dir, files(["package.json", "go.mod"], { scripts: { start: "node a" } }))).toMatchObject({ command: "npm start" });
  });
  it("explains what it looked for in an empty folder", () => {
    const r = detectStart(dir, files([]));
    expect(r).toHaveProperty("error");
    expect((r as { error: string }).error).toContain('--start "node server.js"');
    expect((r as { error: string }).error).toContain("go.mod");
    expect((r as { error: string }).error).toContain("Cargo.toml");
  });
});

describe("startServer", () => {
  it("starts, answers and stops, freeing the port", async () => {
    const port = await freePort();
    const server = await startServer(run("ok-server"), { cwd: fixtures, env: {}, port });
    const res = await httpTransport(server.baseUrl)({ method: "GET", path: "/health", headers: {} });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("application/json");
    expect(JSON.parse(res.text)).toEqual({ status: "ok" });
    await server.stop();
    expect(await waitFree(port, 2000)).toBe(true);
  });

  it("rejects fast with the output when the server exits at once", async () => {
    const port = await freePort();
    const t0 = Date.now();
    const err = await startServer(run("crash-server"), { cwd: fixtures, env: {}, port }).catch((e) => e);
    expect(err).toBeInstanceOf(ServerStartError);
    expect(err.reason).toBe("exited");
    expect(err.lastLines.join("\n")).toContain("boom");
    expect(Date.now() - t0).toBeLessThan(3000);
  });

  it("times out when the server never listens, and kills it", async () => {
    const port = await freePort();
    const err = await startServer(run("slow-server"), { cwd: fixtures, env: {}, port, timeoutMs: 1500 }).catch((e) => e);
    expect(err).toBeInstanceOf(ServerStartError);
    expect(err.reason).toBe("timeout");
    expect(err.lastLines.join("\n")).toContain("never listening");
    expect(err.pid).toBeTypeOf("number");
    await new Promise((r) => setTimeout(r, 500));
    expect(alive(err.pid)).toBe(false);
  });

  it("aborting the signal stops the server and frees the port within 2s", async () => {
    const port = await freePort();
    const ac = new AbortController();
    await startServer(run("ok-server"), { cwd: fixtures, env: {}, port, signal: ac.signal });
    expect(await portIsFree(port)).toBe(false);
    ac.abort();
    expect(await waitFree(port, 2000)).toBe(true);
  });
});

describe("startServer addresses", () => {
  const ipv6 = new Promise<boolean>((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.listen(0, "::1", () => s.close(() => resolve(true)));
  });
  for (const host of ["127.0.0.1", "::1"]) {
    it(`reaches a server bound only to ${host} through baseUrl`, async (ctx) => {
      if (host === "::1" && !(await ipv6)) ctx.skip();
      const port = await freePort();
      const server = await startServer(run("host-server"), { cwd: fixtures, env: { HOST: host }, port });
      try {
        const res = await httpTransport(server.baseUrl)({ method: "GET", path: "/health", headers: {} });
        expect(res.status).toBe(200);
      } finally {
        await server.stop();
      }
    });
  }

  it("stops the whole tree of an npm start run", async () => {
    const port = await freePort();
    const server = await startServer("npm start", { cwd: fixture("npm-start-server"), env: {}, port });
    expect(await portIsFree(port)).toBe(false);
    await server.stop();
    expect(await waitFree(port, 2000)).toBe(true);
  });
});

describe("httpTransport", () => {
  it("rejects when the connection is refused", async () => {
    const port = await freePort();
    await expect(httpTransport(`http://127.0.0.1:${port}`)({ method: "GET", path: "/", headers: {} })).rejects.toThrow();
  });
});

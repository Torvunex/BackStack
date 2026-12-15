import { describe, expect, it } from "vitest";
import { runChallenge, type Transport } from "./engine.ts";
import type { Challenge, Step } from "./schema.ts";

type Reply = { status: number; text?: string };
type Sent = { method: string; path: string; headers: Record<string, string>; body?: string };

function fake(replies: Reply[] | ((req: Sent) => Reply)) {
  const sent: Sent[] = [];
  const t: Transport = {
    async http(req) {
      sent.push(req);
      const r = typeof replies === "function" ? replies(req) : replies[sent.length - 1]!;
      return { status: r.status, headers: {}, text: r.text ?? "" };
    },
  };
  return { t, sent };
}

const challenge = (steps: Step[], extra: Partial<Challenge> = {}): Challenge => ({
  slug: "t",
  version: 1,
  title: "T",
  lesson: { slug: "l", title: "L" },
  help: "own",
  summary: "s",
  needsDatabase: false,
  steps,
  ...extra,
});

const get = (path: string, expect: Extract<Step, { kind: "http" }>["expect"], extra = {}): Step => ({
  kind: "http",
  name: `GET ${path}`,
  request: { method: "GET", path },
  expect,
  ...extra,
});

describe("runChallenge", () => {
  it("passes when status and body match", async () => {
    const { t } = fake([{ status: 200, text: '{"status":"ok","extra":1}' }]);
    const r = await runChallenge(challenge([get("/health", { status: 200, body: [{ path: "", equals: { status: "ok" } }] })]), t);
    expect(r.passed).toBe(true);
    expect(r.checks[0]!.ok).toBe(true);
  });

  it("status list accepts either", async () => {
    const { t } = fake([{ status: 422 }]);
    const r = await runChallenge(challenge([get("/x", { status: [400, 422] })]), t);
    expect(r.passed).toBe(true);
  });

  it("message names request, expectation and result", async () => {
    const { t } = fake([{ status: 200 }]);
    const r = await runChallenge(challenge([get("/nope", { status: 404 })]), t);
    expect(r.checks[0]).toMatchObject({ ok: false, message: "GET /nope should answer 404, got 200" });
  });

  it("body mismatch message", async () => {
    const { t } = fake([{ status: 201, text: '{"title":"buy milk"}' }]);
    const step: Step = {
      kind: "http",
      name: "create",
      request: { method: "POST", path: "/todos", body: { title: "Buy milk" } },
      expect: { status: 201, body: [{ path: "title", equals: "Buy milk" }] },
    };
    const r = await runChallenge(challenge([step]), t);
    expect(r.checks[0]!.message).toBe('POST /todos: "title" should be "Buy milk", got "buy milk" (sent {"title":"Buy milk"})');
  });

  it("non-JSON where JSON is expected", async () => {
    const { t } = fake([{ status: 200, text: "<html>" + "x".repeat(200) }]);
    const r = await runChallenge(challenge([get("/a", { status: 200, body: [{ path: "", type: "object" }] })]), t);
    expect(r.checks[0]!.message).toBe(`GET /a should answer JSON, got: <html>${"x".repeat(74)}...`);
  });

  it("saves and substitutes", async () => {
    const { t, sent } = fake([{ status: 201, text: '{"id":7}' }, { status: 200 }]);
    const r = await runChallenge(
      challenge([
        { kind: "http", name: "make", request: { method: "POST", path: "/todos", body: {} }, expect: { status: 201 }, save: { id: "id" } },
        get("/todos/{{id}}", { status: 200 }),
      ]),
      t,
    );
    expect(r.passed).toBe(true);
    expect(sent[1]!.path).toBe("/todos/7");
  });

  it("substitutes {{rand}} in body leaves and lowercases headers", async () => {
    const { t, sent } = fake([{ status: 200 }]);
    const step: Step = {
      kind: "http",
      name: "s",
      request: { method: "post", path: "/u", headers: { "X-Thing": "a" }, body: { email: "{{rand}}@x.test" } },
      expect: { status: 200 },
    };
    await runChallenge(challenge([step]), t);
    expect(sent[0]!.method).toBe("POST");
    expect(sent[0]!.headers["x-thing"]).toBe("a");
    expect(sent[0]!.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(sent[0]!.body!).email).toMatch(/^[a-z]{8}@x\.test$/);
  });

  it("sends rawBody verbatim as JSON content type", async () => {
    const { t, sent } = fake([{ status: 400 }]);
    const step: Step = { kind: "http", name: "bad", request: { method: "POST", path: "/e", rawBody: "{not json" }, expect: { status: [400, 422] } };
    await runChallenge(challenge([step]), t);
    expect(sent[0]!.body).toBe("{not json");
    expect(sent[0]!.headers["content-type"]).toBe("application/json");
  });

  it("pluck equals compares in order", async () => {
    const text = '{"items":[{"text":"a"},{"text":"b"}]}';
    const check = (equals: string[]): Step => get("/l", { status: 200, body: [{ path: "items", pluck: "text", equals }] });
    expect((await runChallenge(challenge([check(["a", "b"])]), fake([{ status: 200, text }]).t)).passed).toBe(true);
    expect((await runChallenge(challenge([check(["b", "a"])]), fake([{ status: 200, text }]).t)).passed).toBe(false);
  });

  it("type, length and index paths", async () => {
    const { t } = fake([{ status: 200, text: '{"items":[{"text":"a"}],"n":1}' }]);
    const r = await runChallenge(
      challenge([
        get("/l", {
          status: 200,
          body: [
            { path: "items", type: "array" },
            { path: "items", length: 1 },
            { path: "items.0.text", equals: "a" },
            { path: "n", type: "number" },
          ],
        }),
      ]),
      t,
    );
    expect(r.passed).toBe(true);
  });

  it("emptyBody fails on a non-empty 204 body", async () => {
    const step = (): Step => ({ kind: "http", name: "d", request: { method: "DELETE", path: "/t/1" }, expect: { status: 204, emptyBody: true } });
    expect((await runChallenge(challenge([step()]), fake([{ status: 204 }]).t)).passed).toBe(true);
    const r = await runChallenge(challenge([step()]), fake([{ status: 204, text: "{}" }]).t);
    expect(r.checks[0]!.ok).toBe(false);
  });

  it("stops at first failure and marks the rest skipped", async () => {
    const { t, sent } = fake([{ status: 500 }, { status: 200 }]);
    const r = await runChallenge(challenge([get("/a", { status: 200 }), get("/b", { status: 200 }), get("/c", { status: 200 })]), t);
    expect(sent).toHaveLength(1);
    expect(r.passed).toBe(false);
    expect(r.checks.map((c) => c.ok)).toEqual([false, false, false]);
    expect(r.checks[1]!.message).toBe("skipped: an earlier check failed");
    expect(r.checks[2]!.message).toBe("skipped: an earlier check failed");
  });

  it("sql step uses transport.sql and expectRows", async () => {
    const calls: unknown[][] = [];
    const t: Transport = {
      http: async () => ({ status: 201, headers: {}, text: '{"id":3}' }),
      sql: async (q, params) => {
        calls.push([q, params]);
        return { rows: [{ n: 1 }] };
      },
    };
    const sql = (expectRows: number): Step => ({ kind: "sql", name: "row saved", sql: "select 1 where id = $1", params: ["{{id}}"], expectRows });
    const make: Step = { kind: "http", name: "m", request: { method: "POST", path: "/n", body: {} }, expect: { status: 201 }, save: { id: "id" } };
    expect((await runChallenge(challenge([make, sql(1)]), t)).passed).toBe(true);
    expect(calls[0]).toEqual(["select 1 where id = $1", ["3"]]);
    const bad = await runChallenge(challenge([make, sql(0)]), t);
    expect(bad.checks[1]!.ok).toBe(false);
  });

  it("a sql step with failMessage reports that message when the row count is wrong", async () => {
    const t: Transport = { http: async () => ({ status: 200, headers: {}, text: "{}" }), sql: async () => ({ rows: [] }) };
    const step: Step = { kind: "sql", name: "guard", sql: "select 1", expectRows: 1, failMessage: "saved elsewhere" };
    const r = await runChallenge(challenge([step]), t);
    expect(r.checks[0]).toEqual({ name: "guard", ok: false, message: "saved elsewhere" });
  });

  it("a sql step without a sql transport fails", async () => {
    const r = await runChallenge(challenge([{ kind: "sql", name: "q", sql: "select 1" }]), fake([]).t);
    expect(r.passed).toBe(false);
  });

  it('a transport error (ECONNREFUSED) fails the step with "the server stopped answering"', async () => {
    const t: Transport = { http: async () => { throw new Error("connect ECONNREFUSED 127.0.0.1:8000"); } };
    const r = await runChallenge(challenge([get("/a", { status: 200 })]), t);
    expect(r.checks[0]!.ok).toBe(false);
    expect(r.checks[0]!.message).toContain("the server stopped answering");
  });

  it("does not send once aborted", async () => {
    const { t, sent } = fake([{ status: 200 }]);
    const ctl = new AbortController();
    ctl.abort();
    const r = await runChallenge(challenge([get("/a", { status: 200 })]), t, { signal: ctl.signal });
    expect(sent).toHaveLength(0);
    expect(r.passed).toBe(false);
  });

  it("a failing status check says what was sent and what came back", async () => {
    const { t } = fake([{ status: 201, text: '{"id":1,"title":""}' }]);
    const step: Step = { kind: "http", name: "empty title", request: { method: "POST", path: "/todos", body: { title: "" } }, expect: { status: [400, 422] } };
    const r = await runChallenge(challenge([step]), t);
    expect(r.checks[0]!.message).toBe('POST /todos should answer 400 or 422, got 201 (sent {"title":""}) (the server answered: {"id":1,"title":""})');
  });

  it("a long request body and a long reply are shortened", async () => {
    const { t } = fake([{ status: 200, text: "y".repeat(300) }]);
    const step: Step = { kind: "http", name: "long", request: { method: "POST", path: "/t", body: { title: "x".repeat(200) } }, expect: { status: 400 } };
    const m = (await runChallenge(challenge([step]), t)).checks[0]!.message;
    expect(m).toContain(`(sent {"title":"${"x".repeat(50)}...)`);
    expect(m).toContain(`(the server answered: ${"y".repeat(80)}...)`);
    expect(m.length).toBeLessThan(250);
  });

  it("a body check failure also says what was sent", async () => {
    const { t } = fake([{ status: 201, text: '{"title":"buy milk"}' }]);
    const step: Step = {
      kind: "http",
      name: "create",
      request: { method: "POST", path: "/todos", body: { title: "Buy milk" } },
      expect: { status: 201, body: [{ path: "title", equals: "Buy milk" }] },
    };
    const m = (await runChallenge(challenge([step]), t)).checks[0]!.message;
    expect(m).toBe('POST /todos: "title" should be "Buy milk", got "buy milk" (sent {"title":"Buy milk"})');
  });

  it("a 5xx answer is marked as a server fault, a 4xx is not", async () => {
    const five = await runChallenge(challenge([get("/a", { status: 200 })]), fake([{ status: 500, text: "boom" }]).t);
    expect(five.checks[0]!.serverFault).toBe(true);
    const four = await runChallenge(challenge([get("/a", { status: 200 })]), fake([{ status: 404 }]).t);
    expect(four.checks[0]!.serverFault).toBeUndefined();
  });

  it("a dropped connection is a server fault; a timeout is not and says the server is still running", async () => {
    const drop: Transport = { http: async () => { throw new Error("fetch failed"); } };
    const dropped = await runChallenge(challenge([get("/a", { status: 200 })]), drop);
    expect(dropped.checks[0]!.serverFault).toBe(true);
    const slow: Transport = { http: async () => { throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }); } };
    const timed = await runChallenge(challenge([get("/a", { status: 200 })]), slow);
    expect(timed.checks[0]!.message).toBe("GET /a: got no answer within 5 s — does the route send a response?");
    expect(timed.checks[0]!.serverFault).toBeUndefined();
  });

  it("encodes saved values put into the path", async () => {
    const { t, sent } = fake([{ status: 200, text: '{"next":"a+b/c=="}' }, { status: 200 }]);
    const first: Step = get("/notes", { status: 200 }, { save: { next: "next" } });
    await runChallenge(challenge([first, get("/notes?cursor={{next}}", { status: 200 })]), t);
    expect(sent[1]!.path).toBe("/notes?cursor=a%2Bb%2Fc%3D%3D");
  });

  describe("onCheck", () => {
    const three = () => challenge([get("/a", { status: 200 }), get("/b", { status: 200 }), get("/c", { status: 200 })]);

    it("calls onCheck once per step in order with index and total", async () => {
      const { t } = fake([{ status: 200 }, { status: 200 }, { status: 200 }]);
      const seen: [string, number, number][] = [];
      await runChallenge(three(), t, { onCheck: (c, i, n) => seen.push([c.name, i, n]) });
      expect(seen).toEqual([["GET /a", 0, 3], ["GET /b", 1, 3], ["GET /c", 2, 3]]);
    });

    it("reports skipped steps after a failure", async () => {
      const { t } = fake([{ status: 200 }, { status: 500 }, { status: 200 }]);
      const seen: { ok: boolean; message: string }[] = [];
      await runChallenge(three(), t, { onCheck: (c) => seen.push({ ok: c.ok, message: c.message }) });
      expect(seen.map((c) => c.ok)).toEqual([true, false, false]);
      expect(seen[2]!.message).toMatch(/^skipped/);
    });

    it("a throwing onCheck does not stop the run", async () => {
      const { t } = fake([{ status: 200 }, { status: 200 }, { status: 200 }]);
      const r = await runChallenge(three(), t, {
        onCheck: () => {
          throw new Error("boom");
        },
      });
      expect(r.checks).toHaveLength(3);
      expect(r.passed).toBe(true);
    });
  });
});

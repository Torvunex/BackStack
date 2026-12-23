import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { getChallenge } from "@backstack/challenges";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";
import { confirmLink, normalizeUserCode, savePass } from "./service.js";

const app = createApp({
  pingDb: async () => "now",
  db,
  loginLimit: 1000,
  registerLimit: 1000,
  labLinkStartLimit: 1000,
  labLinkTokenLimit: 1000,
  labPassLimit: 1000,
  labLinkConfirmLimit: 1000,
  labRunLimit: 1000,
});
const creds = { email: "a@x.com", password: "correct-horse-battery", displayName: "Ann", timezone: "Asia/Dhaka" };
const other = { ...creds, email: "b@x.com", displayName: "Bob" };
const NO_LONGER_LINKED = "This computer is no longer linked. Run the command again to link it.";

async function signUp(c = creds) {
  const res = await request(app).post("/api/v1/auth/register").send(c);
  return { cookie: (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!, id: res.body.user.id as string };
}

async function startLink(deviceName = "My laptop") {
  const res = await request(app).post("/api/v1/lab/link/start").send({ deviceName });
  expect(res.status).toBe(201);
  return res.body as { deviceCode: string; userCode: string; expiresAt: string; interval: number };
}

/** Links a computer to the signed-in user and returns its device token. */
async function linkDevice(cookie: string, deviceName = "My laptop") {
  const { deviceCode, userCode } = await startLink(deviceName);
  expect((await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode })).status).toBe(200);
  const res = await request(app).post("/api/v1/lab/link/token").send({ deviceCode });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

describe("lab", () => {
  beforeEach(async () => {
    await pool.query("TRUNCATE users CASCADE");
    await pool.query("TRUNCATE lab_link_codes");
  });
  afterAll(async () => {
    await pool.end();
  });

  describe("normalizeUserCode", () => {
    it("uppercases and drops spaces and dashes", () => {
      expect(normalizeUserCode("abcd efgh")).toBe("ABCDEFGH");
      expect(normalizeUserCode(" ab-cd  ef-gh ")).toBe("ABCDEFGH");
      expect(normalizeUserCode("ABCD-EFGH")).toBe("ABCDEFGH");
    });
  });

  describe("linking", () => {
    it("runs the full flow and the token works once", async () => {
      const { cookie, id } = await signUp();
      const start = await startLink("Ann's PC");
      expect(start.userCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/);
      expect(start.deviceCode).toMatch(/^[0-9a-f]{64}$/);
      expect(start.interval).toBe(2);
      expect(new Date(start.expiresAt).getTime()).toBeGreaterThan(Date.now() + 9 * 60_000);

      const pending = await request(app).post("/api/v1/lab/link/token").send({ deviceCode: start.deviceCode });
      expect(pending.status).toBe(202);
      expect(pending.body).toEqual({ status: "pending" });

      const confirm = await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode: start.userCode });
      expect(confirm.status).toBe(200);
      expect(confirm.body).toEqual({ deviceName: "Ann's PC" });

      const got = await request(app).post("/api/v1/lab/link/token").send({ deviceCode: start.deviceCode });
      expect(got.status).toBe(200);
      expect(got.body.token).toMatch(/^[0-9a-f]{64}$/);

      const again = await request(app).post("/api/v1/lab/link/token").send({ deviceCode: start.deviceCode });
      expect(again.status).toBe(410);
      expect(again.body.error).toBe("This code has expired. Run the command again.");

      const devices = await request(app).get("/api/v1/lab/devices").set("Cookie", cookie);
      expect(devices.body.devices).toHaveLength(1);
      expect(devices.body.devices[0]).toMatchObject({ name: "Ann's PC", lastUsedAt: null });
      const rows = await pool.query("select user_id, token_hash from lab_devices");
      expect(rows.rows[0].user_id).toBe(id);
      expect(rows.rows[0].token_hash).not.toBe(got.body.token);
    });

    it("confirm accepts lowercase, spaces and a missing dash", async () => {
      const { cookie } = await signUp();
      for (const shape of [(c: string) => c.toLowerCase(), (c: string) => c.replace("-", " "), (c: string) => c.replace("-", ""), (c: string) => ` ${c.toLowerCase().replace("-", " ")} `]) {
        const { userCode } = await startLink();
        const res = await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode: shape(userCode) });
        expect(res.status).toBe(200);
      }
    });

    it("when several people confirm the same code at once, only one links it, and the computer goes to them", async () => {
      const people = await Promise.all(Array.from({ length: 8 }, (_, i) => signUp({ ...creds, email: `p${i}@x.com` })));
      const { deviceCode, userCode } = await startLink();
      // Called directly, not over HTTP, so the confirms overlap as tightly as possible.
      const results = await Promise.all(people.map((u) => confirmLink(db, u.id, userCode)));
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => !r.ok && r.reason === "used")).toHaveLength(people.length - 1);
      const winner = people[results.findIndex((r) => r.ok)]!;
      expect((await request(app).post("/api/v1/lab/link/token").send({ deviceCode })).status).toBe(200);
      const owners = await pool.query("select user_id from lab_devices");
      expect(owners.rows).toEqual([{ user_id: winner.id }]);
    });

    it("two token polls at once give out one token and link one computer", async () => {
      const { cookie } = await signUp();
      const { deviceCode, userCode } = await startLink();
      await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode });
      const polls = await Promise.all(Array.from({ length: 4 }, () => request(app).post("/api/v1/lab/link/token").send({ deviceCode })));
      expect(polls.filter((p) => p.status === 200)).toHaveLength(1);
      expect(polls.filter((p) => p.status === 410)).toHaveLength(3);
      expect((await pool.query("select 1 from lab_devices")).rowCount).toBe(1);
    });

    it("stores only a hash of the device code, never the code itself", async () => {
      const { deviceCode } = await startLink();
      const { rows } = await pool.query("select * from lab_link_codes");
      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(deviceCode);
    });

    it("starting a link clears codes that expired over an hour ago, and keeps the rest", async () => {
      await startLink("old");
      await startLink("recent");
      await pool.query("update lab_link_codes set expires_at = now() - interval '2 hours' where device_name = 'old'");
      await pool.query("update lab_link_codes set expires_at = now() - interval '30 minutes' where device_name = 'recent'");
      await startLink("new");
      const { rows } = await pool.query("select device_name from lab_link_codes order by device_name");
      expect(rows.map((r) => r.device_name)).toEqual(["new", "recent"]);
    });

    it("the computer list shows only your own computers, and never their tokens", async () => {
      const ann = await signUp();
      const bob = await signUp(other);
      const token = await linkDevice(ann.cookie, "Ann's PC");
      await linkDevice(bob.cookie, "Bob's PC");
      const res = await request(app).get("/api/v1/lab/devices").set("Cookie", ann.cookie);
      expect(res.body.devices.map((d: { name: string }) => d.name)).toEqual(["Ann's PC"]);
      expect(Object.keys(res.body.devices[0]).sort()).toEqual(["createdAt", "id", "lastUsedAt", "name"]);
      expect(JSON.stringify(res.body)).not.toContain(token);
    });

    it("rejects bad input on start", async () => {
      for (const body of [{}, { deviceName: "" }, { deviceName: "x".repeat(61) }, { deviceName: 5 }]) {
        const res = await request(app).post("/api/v1/lab/link/start").send(body);
        expect(res.status).toBe(400);
        expect(res.body.error).toBe("Invalid input");
      }
    });

    it("an unknown user code is 404", async () => {
      const { cookie } = await signUp();
      const res = await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode: "ZZZZ-ZZZZ" });
      expect(res.status).toBe(404);
      expect(res.body.error).toBe("No computer is waiting with this code.");
    });

    it("lookup names the waiting computer without linking it", async () => {
      const { cookie } = await signUp();
      const { deviceCode, userCode } = await startLink("Ann's PC");
      const res = await request(app).post("/api/v1/lab/link/lookup").set("Cookie", cookie).send({ userCode: userCode.toLowerCase() });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ deviceName: "Ann's PC" });
      // Still waiting: nothing was linked.
      expect((await request(app).post("/api/v1/lab/link/token").send({ deviceCode })).status).toBe(202);
    });

    it("lookup answers like confirm for unknown, expired and used codes, and needs a cookie", async () => {
      const a = await signUp();
      expect((await request(app).post("/api/v1/lab/link/lookup").set("Cookie", a.cookie).send({ userCode: "ZZZZ-ZZZZ" })).status).toBe(404);
      const used = await startLink();
      await request(app).post("/api/v1/lab/link/confirm").set("Cookie", a.cookie).send({ userCode: used.userCode });
      expect((await request(app).post("/api/v1/lab/link/lookup").set("Cookie", a.cookie).send({ userCode: used.userCode })).status).toBe(409);
      const old = await startLink();
      await pool.query("UPDATE lab_link_codes SET expires_at = now() - interval '1 second' WHERE user_code = $1", [normalizeUserCode(old.userCode)]);
      expect((await request(app).post("/api/v1/lab/link/lookup").set("Cookie", a.cookie).send({ userCode: old.userCode })).status).toBe(410);
      expect((await request(app).post("/api/v1/lab/link/lookup").send({ userCode: old.userCode })).status).toBe(401);
    });

    it("lookups and confirms share one attempt limit per user", async () => {
      const limited = createApp({ pingDb: async () => "now", db, registerLimit: 1000, labLinkConfirmLimit: 2 });
      const res = await request(limited).post("/api/v1/auth/register").send(creds);
      const cookie = (res.headers["set-cookie"] as unknown as string[])[0]!.split(";")[0]!;
      const send = (path: string) => request(limited).post(`/api/v1/lab/link/${path}`).set("Cookie", cookie).send({ userCode: "ZZZZ-ZZZZ" });
      expect((await send("lookup")).status).toBe(404);
      expect((await send("confirm")).status).toBe(404);
      expect((await send("lookup")).status).toBe(429);
    });

    it("an unknown device code is 410", async () => {
      const res = await request(app).post("/api/v1/lab/link/token").send({ deviceCode: "f".repeat(64) });
      expect(res.status).toBe(410);
    });

    it("an expired code is 410 on confirm and on token", async () => {
      const { cookie } = await signUp();
      const { deviceCode, userCode } = await startLink();
      await pool.query("update lab_link_codes set expires_at = now() - interval '1 minute'");
      const confirm = await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode });
      expect(confirm.status).toBe(410);
      expect(confirm.body.error).toBe("This code has expired. Run the command again.");
      const token = await request(app).post("/api/v1/lab/link/token").send({ deviceCode });
      expect(token.status).toBe(410);
    });

    it("an expired but confirmed code gives no token", async () => {
      const { cookie } = await signUp();
      const { deviceCode, userCode } = await startLink();
      await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode });
      await pool.query("update lab_link_codes set expires_at = now() - interval '1 minute'");
      expect((await request(app).post("/api/v1/lab/link/token").send({ deviceCode })).status).toBe(410);
      expect((await pool.query("select 1 from lab_devices")).rowCount).toBe(0);
    });

    it("a code that was already confirmed is 409", async () => {
      const a = await signUp();
      const b = await signUp(other);
      const { userCode } = await startLink();
      expect((await request(app).post("/api/v1/lab/link/confirm").set("Cookie", a.cookie).send({ userCode })).status).toBe(200);
      const res = await request(app).post("/api/v1/lab/link/confirm").set("Cookie", b.cookie).send({ userCode });
      expect(res.status).toBe(409);
    });

    it("confirm refuses when 5 computers were linked in the last hour", async () => {
      const { cookie, id } = await signUp();
      for (let i = 0; i < 5; i++) {
        await pool.query("insert into lab_devices (user_id, token_hash, name) values ($1, $2, 'old')", [id, `h${i}`]);
      }
      const { userCode } = await startLink();
      const res = await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode });
      expect(res.status).toBe(429);
      expect(res.body.error).toBe("Too many computers linked in the last hour. Try again later.");

      await pool.query("update lab_devices set created_at = now() - interval '2 hours' where token_hash = 'h0'");
      expect((await request(app).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode })).status).toBe(200);
    });

    it("confirm, devices and delete need a cookie", async () => {
      const { userCode } = await startLink();
      expect((await request(app).post("/api/v1/lab/link/confirm").send({ userCode })).status).toBe(401);
      expect((await request(app).get("/api/v1/lab/devices")).status).toBe(401);
      expect((await request(app).delete("/api/v1/lab/devices/00000000-0000-0000-0000-000000000000")).status).toBe(401);
      expect((await request(app).get("/api/v1/lab/passes")).status).toBe(401);
    });
  });

  describe("start rate limit", () => {
    it("allows 10 per hour per visitor by default", async () => {
      const limited = createApp({ pingDb: async () => "now", db });
      for (let i = 0; i < 10; i++) {
        expect((await request(limited).post("/api/v1/lab/link/start").send({ deviceName: "pc" })).status).toBe(201);
      }
      expect((await request(limited).post("/api/v1/lab/link/start").send({ deviceName: "pc" })).status).toBe(429);
    });
  });

  describe("confirm rate limit", () => {
    it("is per signed-in user (20 per 10 minutes by default, 3 here)", async () => {
      const limited = createApp({ pingDb: async () => "now", db, labLinkConfirmLimit: 3 });
      const reg = async (c: typeof creds) => (await request(limited).post("/api/v1/auth/register").send(c)).headers["set-cookie"] as unknown as string[];
      const cookieA = (await reg(creds))[0]!.split(";")[0]!;
      const cookieB = (await reg(other))[0]!.split(";")[0]!;
      const confirm = (cookie: string) => request(limited).post("/api/v1/lab/link/confirm").set("Cookie", cookie).send({ userCode: "ABCD-2345" });
      for (let i = 0; i < 3; i++) expect((await confirm(cookieA)).status).toBe(404);
      expect((await confirm(cookieA)).status).toBe(429);
      expect((await confirm(cookieB)).status).toBe(404);
    });
  });

  describe("passes", () => {
    /** Reports a run of the challenge as the CLI does: its first `count` steps, each `ok`. */
    const reportRun = async (token: string, slug = "01-health-check", opts: { count?: number; ok?: boolean; status?: string } = {}) => {
      const steps = getChallenge(slug)!.steps;
      const checks = steps.slice(0, opts.count ?? steps.length).map((s) => ({ name: s.name, ok: opts.ok ?? true, message: "" }));
      const res = await request(app)
        .put(`/api/v1/lab/runs/${slug}`)
        .set("Authorization", `Bearer ${token}`)
        .send({ version: 1, status: opts.status ?? "running", checks });
      expect(res.status).toBe(204);
    };
    const NO_RUN = "No finished run of this challenge from this computer reached BackStack. Run the check again with the latest version: npx backstack-lab@latest";
    const pass = (token: string, challenge = "01-health-check") =>
      request(app).post("/api/v1/lab/passes").set("Authorization", `Bearer ${token}`).send({ challenge, version: 1 });
    const expectRefused = async (token: string) => {
      const res = await pass(token);
      expect(res.status).toBe(409);
      expect(res.body.error).toBe(NO_RUN);
      expect((await pool.query("select 1 from lab_passes")).rowCount).toBe(0);
    };

    it("refuses a pass with no run behind it", async () => {
      const { cookie } = await signUp();
      await expectRefused(await linkDevice(cookie));
    });

    it("refuses a pass when the run has a failed check", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await reportRun(token, "01-health-check", { ok: false, status: "failed" });
      await expectRefused(token);
    });

    it("refuses a pass when the run stopped before every check", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await reportRun(token, "01-health-check", { count: 1 });
      await expectRefused(token);
    });

    it("refuses a pass when the run came from another of the learner's computers", async () => {
      const { cookie } = await signUp();
      const laptop = await linkDevice(cookie, "laptop");
      const desktop = await linkDevice(cookie, "desktop");
      await reportRun(laptop);
      await expectRefused(desktop);
    });

    it("refuses a pass when the run is over 10 minutes old or for another version", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await reportRun(token);
      await pool.query("update lab_runs set updated_at = now() - interval '11 minutes'");
      await expectRefused(token);
      await reportRun(token);
      await pool.query("update lab_runs set version = 2");
      await expectRefused(token);
    });

    it("refuses a pass for a different challenge than the one that ran", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await reportRun(token, "02-echo-json");
      await expectRefused(token);
    });

    it("accepts a pass right after a complete run, whether it still says running or passed", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await reportRun(token, "01-health-check", { status: "passed" });
      expect((await pass(token)).status).toBe(201);
    });

    it("saves a first pass, then reports it as not first", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      const auth = { Authorization: `Bearer ${token}` };
      await reportRun(token);

      const first = await request(app).post("/api/v1/lab/passes").set(auth).send({ challenge: "01-health-check", version: 1 });
      expect(first.status).toBe(201);
      expect(first.body).toEqual({ first: true });
      const second = await request(app).post("/api/v1/lab/passes").set(auth).send({ challenge: "01-health-check", version: 1 });
      expect(second.status).toBe(200);
      expect(second.body).toEqual({ first: false });

      const list = await request(app).get("/api/v1/lab/passes").set("Cookie", cookie);
      expect(list.status).toBe(200);
      expect(list.body.passes).toHaveLength(1);
      expect(list.body.passes[0]).toMatchObject({ challenge: "01-health-check", version: 1 });
      expect(typeof list.body.passes[0].passedAt).toBe("string");

      const devices = await request(app).get("/api/v1/lab/devices").set("Cookie", cookie);
      expect(devices.body.devices[0].lastUsedAt).not.toBeNull();
    });

    it("a higher version updates the saved pass but keeps the date of the first pass", async () => {
      const { id } = await signUp();
      expect(await savePass(db, id, "02-echo-json", 2)).toEqual({ first: true });
      await pool.query("update lab_passes set passed_at = '2020-01-01T00:00:00Z'");

      expect(await savePass(db, id, "02-echo-json", 1)).toEqual({ first: false });
      let row = (await pool.query("select version, passed_at from lab_passes")).rows[0];
      expect(row.version).toBe(2);
      expect(new Date(row.passed_at).getUTCFullYear()).toBe(2020);

      await savePass(db, id, "02-echo-json", 3);
      row = (await pool.query("select version, passed_at from lab_passes")).rows[0];
      expect(row.version).toBe(3);
      expect(new Date(row.passed_at).getUTCFullYear()).toBe(2020);
    });

    it("a version above the challenge's current one is a 400 and saves nothing", async () => {
      const { cookie } = await signUp();
      const auth = { Authorization: `Bearer ${await linkDevice(cookie)}` };
      const res = await request(app).post("/api/v1/lab/passes").set(auth).send({ challenge: "01-health-check", version: 99 });
      expect(res.status).toBe(400);
      expect((await pool.query("select 1 from lab_passes")).rowCount).toBe(0);
    });

    it("rejects an unknown challenge and a bad body with 400", async () => {
      const { cookie } = await signUp();
      const auth = { Authorization: `Bearer ${await linkDevice(cookie)}` };
      for (const body of [{ challenge: "99-nope", version: 1 }, { challenge: "01-health-check" }, { challenge: "01-health-check", version: 0 }, { challenge: "01-health-check", version: 1.5 }]) {
        const res = await request(app).post("/api/v1/lab/passes").set(auth).send(body);
        expect(res.status).toBe(400);
      }
    });

    it("a missing, malformed or wrong token is 401", async () => {
      const body = { challenge: "01-health-check", version: 1 };
      const headers: Record<string, string>[] = [{}, { Authorization: "Bearer nope" }, { Authorization: "Basic abc" }, { Authorization: "Bearer" }, { Authorization: "abc" }];
      for (const h of headers) {
        const res = await request(app).post("/api/v1/lab/passes").set(h).send(body);
        expect(res.status).toBe(401);
        expect(res.body.error).toBe(NO_LONGER_LINKED);
      }
    });

    it("deleting a device unlinks it", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      const devices = await request(app).get("/api/v1/lab/devices").set("Cookie", cookie);
      const id = devices.body.devices[0].id as string;
      expect((await request(app).delete(`/api/v1/lab/devices/${id}`).set("Cookie", cookie)).status).toBe(204);
      const res = await request(app).post("/api/v1/lab/passes").set("Authorization", `Bearer ${token}`).send({ challenge: "01-health-check", version: 1 });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe(NO_LONGER_LINKED);
    });

    it("another user's device, or a non-uuid id, is 404", async () => {
      const a = await signUp();
      const b = await signUp(other);
      await linkDevice(a.cookie);
      const id = (await request(app).get("/api/v1/lab/devices").set("Cookie", a.cookie)).body.devices[0].id as string;
      expect((await request(app).delete(`/api/v1/lab/devices/${id}`).set("Cookie", b.cookie)).status).toBe(404);
      expect((await request(app).delete("/api/v1/lab/devices/not-a-uuid").set("Cookie", b.cookie)).status).toBe(404);
      expect((await request(app).get("/api/v1/lab/devices").set("Cookie", a.cookie)).body.devices).toHaveLength(1);
    });

    it("passes are per account", async () => {
      const a = await signUp();
      const b = await signUp(other);
      const token = await linkDevice(a.cookie);
      await reportRun(token);
      expect((await pass(token)).status).toBe(201);
      expect((await request(app).get("/api/v1/lab/passes").set("Cookie", b.cookie)).body.passes).toEqual([]);
    });
  });
  describe("runs", () => {
    const slug = "01-health-check";
    const names = getChallenge(slug)!.steps.map((s) => s.name);
    const check = (i: number, over: Partial<{ ok: boolean; message: string }> = {}) => ({ name: names[i]!, ok: true, message: "", ...over });
    const put = (token: string | null, body: unknown, challenge = slug) => {
      const r = request(app).put(`/api/v1/lab/runs/${challenge}`);
      return (token ? r.set("Authorization", `Bearer ${token}`) : r).send(body as object);
    };
    const get = (cookie: string, challenge = slug) => request(app).get(`/api/v1/lab/runs/${challenge}`).set("Cookie", cookie);
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    it("PUT without a valid token is 401", async () => {
      const body = { version: 1, status: "running", checks: [] };
      for (const h of [{}, { Authorization: "Bearer nope" }, { Authorization: "Basic abc" }]) {
        const res = await request(app).put(`/api/v1/lab/runs/${slug}`).set(h).send(body);
        expect(res.status).toBe(401);
        expect(res.body.error).toBe(NO_LONGER_LINKED);
      }
    });

    it("PUT with a bad body is 400 and saves nothing", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      const bad: [unknown, string?][] = [
        [{ version: 1, status: "running", checks: [] }, "99-nope"],
        [{ version: 1, status: "running", checks: [{ ...check(0), name: "Something else" }] }],
        [{ version: 1, status: "running", checks: [...names.map((_, i) => check(i)), check(0)] }],
        [{ version: 1, status: "paused", checks: [] }],
        [{ version: 99, status: "running", checks: [] }],
        [{ version: 0, status: "running", checks: [] }],
        [{ status: "running", checks: [] }],
        [{ version: 1, status: "running" }],
        [{ version: 1, status: "running", checks: [{ name: names[0], ok: "yes", message: "" }] }],
      ];
      for (const [body, challenge] of bad) expect((await put(token, body, challenge)).status).toBe(400);
      expect((await pool.query("select 1 from lab_runs")).rowCount).toBe(0);
    });

    it("PUT then GET gives the run to its owner, with the computer's name", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie, "Rafi's laptop");
      expect((await put(token, { version: 1, status: "running", checks: [check(0)] })).status).toBe(204);
      const res = await get(cookie);
      expect(res.status).toBe(200);
      expect(res.body.run).toMatchObject({ status: "running", deviceName: "Rafi's laptop", checks: [check(0)] });
      expect(typeof res.body.run.startedAt).toBe("string");
      expect(typeof res.body.run.updatedAt).toBe("string");
    });

    it("GET with no run yet is { run: null }", async () => {
      const { cookie } = await signUp();
      const res = await get(cookie);
      expect(res.status).toBe(200);
      expect(res.body.run).toBeNull();
      // The page judges how old a run is by this clock, not by the learner's.
      expect(Math.abs(Date.parse(res.body.now) - Date.now())).toBeLessThan(5000);
    });

    it("two PUTs leave one row holding the latest state", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await put(token, { version: 1, status: "running", checks: [] });
      await put(token, { version: 1, status: "passed", checks: names.map((_, i) => check(i)) });
      expect((await pool.query("select status from lab_runs")).rows).toEqual([{ status: "passed" }]);
      expect((await get(cookie)).body.run.checks).toHaveLength(names.length);
    });

    it("a run starting resets startedAt; later updates keep it", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await put(token, { version: 1, status: "running", checks: [] });
      const a = (await get(cookie)).body.run;
      await sleep(25);
      await put(token, { version: 1, status: "running", checks: [check(0)] });
      const b = (await get(cookie)).body.run;
      expect(b.startedAt).toBe(a.startedAt);
      expect(new Date(b.updatedAt).getTime()).toBeGreaterThan(new Date(a.updatedAt).getTime());
      await sleep(25);
      await put(token, { version: 1, status: "running", checks: [] });
      const c = (await get(cookie)).body.run;
      expect(new Date(c.startedAt).getTime()).toBeGreaterThan(new Date(a.startedAt).getTime());
    });

    it("GET is for the owner only", async () => {
      const a = await signUp();
      const b = await signUp(other);
      await put(await linkDevice(a.cookie), { version: 1, status: "running", checks: [] });
      expect((await get(b.cookie)).body.run).toBeNull();
      expect((await request(app).get(`/api/v1/lab/runs/${slug}`)).status).toBe(401);
      expect((await get(a.cookie, "99-nope")).status).toBe(404);
    });

    it("a running row not updated for 2 minutes reads as stopped", async () => {
      const { cookie } = await signUp();
      await put(await linkDevice(cookie), { version: 1, status: "running", checks: [check(0)] });
      await pool.query("update lab_runs set updated_at = now() - interval '3 minutes'");
      expect((await get(cookie)).body.run.status).toBe("stopped");
      await pool.query("update lab_runs set status = 'passed'");
      expect((await get(cookie)).body.run.status).toBe("passed");
    });

    it("long messages are cut to 300 characters", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      expect((await put(token, { version: 1, status: "failed", checks: [check(0, { ok: false, message: "x".repeat(1500) })] })).status).toBe(204);
      expect((await get(cookie)).body.run.checks[0].message).toHaveLength(300);
      expect((await put(token, { version: 1, status: "failed", checks: [check(0, { ok: false, message: "x".repeat(2001) })] })).status).toBe(400);
    });

    it("messages with control characters or a split emoji are stored cleanly, not a 500", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      const message = "bad\u0000byte " + "x".repeat(285) + "😀😀";
      expect((await put(token, { version: 1, status: "failed", checks: [check(0, { ok: false, message })] })).status).toBe(204);
      const stored = (await get(cookie)).body.run.checks[0].message as string;
      expect(stored).not.toContain("\u0000");
      expect(stored).not.toMatch(/[\uD800-\uDFFF]/u);
      expect(Array.from(stored).length).toBeLessThanOrEqual(300);
    });

    it("runs never touch passes", async () => {
      const { cookie, id } = await signUp();
      const token = await linkDevice(cookie);
      await savePass(db, id, slug, 1);
      const before = (await pool.query("select * from lab_passes")).rows;
      await put(token, { version: 1, status: "running", checks: [] });
      await put(token, { version: 1, status: "failed", checks: [check(0, { ok: false, message: "nope" })] });
      expect((await pool.query("select * from lab_passes")).rows).toEqual(before);
    });

    it("removing the computer removes its run", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      await put(token, { version: 1, status: "running", checks: [] });
      const id = (await request(app).get("/api/v1/lab/devices").set("Cookie", cookie)).body.devices[0].id as string;
      await request(app).delete(`/api/v1/lab/devices/${id}`).set("Cookie", cookie);
      expect((await pool.query("select 1 from lab_runs")).rowCount).toBe(0);
    });
  });
});

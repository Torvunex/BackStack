import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { db, pool } from "../db/index.js";
import { normalizeUserCode, savePass } from "./service.js";

const app = createApp({
  pingDb: async () => "now",
  db,
  loginLimit: 1000,
  registerLimit: 1000,
  labLinkStartLimit: 1000,
  labLinkTokenLimit: 1000,
  labPassLimit: 1000,
  labLinkConfirmLimit: 1000,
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
    it("saves a first pass, then reports it as not first", async () => {
      const { cookie } = await signUp();
      const token = await linkDevice(cookie);
      const auth = { Authorization: `Bearer ${token}` };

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
      await request(app).post("/api/v1/lab/passes").set("Authorization", `Bearer ${token}`).send({ challenge: "01-health-check", version: 1 });
      expect((await request(app).get("/api/v1/lab/passes").set("Cookie", b.cookie)).body.passes).toEqual([]);
    });
  });
});

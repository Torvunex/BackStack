import net from "node:net";
import pg from "pg";
import { describe, expect, it } from "vitest";
import { describeDb, prepareLabDb, readLabDatabaseUrl, sameDatabase, sqlTransport } from "./labDb.ts";
import { ensureLocalDb } from "./testDb.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

describe("sameDatabase", () => {
  it("ignores credentials, query, scheme, host case and the default port", () => {
    expect(sameDatabase("postgresql://u:p@Host:5432/db?sslmode=require", "postgres://x@host/db")).toBe(true);
  });
  it("tells different databases, hosts and ports apart", () => {
    expect(sameDatabase("postgres://u@host/db", "postgres://u@host/other")).toBe(false);
    expect(sameDatabase("postgres://u@host/db", "postgres://u@elsewhere/db")).toBe(false);
    expect(sameDatabase("postgres://u@host/db", "postgres://u@host:5433/db")).toBe(false);
  });
});

describe("sameDatabase fails closed", () => {
  it("treats Neon pooled and direct hosts as one database", () => {
    expect(
      sameDatabase("postgres://u:p@ep-cool-1234-pooler.us-east-2.aws.neon.tech/neondb", "postgres://u:p@ep-cool-1234.us-east-2.aws.neon.tech/neondb"),
    ).toBe(true);
  });
  it("treats the loopback spellings as one host", () => {
    for (const host of ["localhost", "127.0.0.1", "[::1]", ""]) {
      expect(sameDatabase("postgres://u@localhost/db", `postgres://u@${host}/db`)).toBe(true);
    }
  });
  it("refuses (says same) when either address cannot be read", () => {
    expect(sameDatabase("not a url", "postgres://u@host/db")).toBe(true);
    expect(sameDatabase("postgres://u@host/db", "")).toBe(true);
  });
});

describe("describeDb", () => {
  it("says the default database when the address names none", () => {
    expect(describeDb("postgres://u:secret@db.example.com:5432")).toBe("the default database on db.example.com");
    expect(describeDb("postgres://u:secret@db.example.com:5432/")).toBe("the default database on db.example.com");
  });
  it("names the database and host without the password", () => {
    expect(describeDb("postgres://u:secret@Db.Example.com:5432/notes?x=1")).toBe("notes on db.example.com");
  });
});

describe("readLabDatabaseUrl", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-env-"));
  it("prefers the environment, then reads the .env file", () => {
    fs.writeFileSync(path.join(dir, ".env"), '# c\nDATABASE_URL="postgres://a/main"\nexport LAB_DATABASE_URL=postgres://a/lab\n');
    expect(readLabDatabaseUrl(dir, {})).toEqual({ main: "postgres://a/main", lab: "postgres://a/lab", mains: ["postgres://a/main"] });
    expect(readLabDatabaseUrl(dir, { LAB_DATABASE_URL: "postgres://env/lab" })).toEqual({ main: "postgres://a/main", lab: "postgres://env/lab", mains: ["postgres://a/main"] });
  });
  it("returns the DATABASE_URL of both the environment and .env in mains", () => {
    fs.writeFileSync(path.join(dir, ".env"), "DATABASE_URL=postgres://a/main\n");
    expect(readLabDatabaseUrl(dir, { DATABASE_URL: "postgres://env/main" }).mains).toEqual(["postgres://env/main", "postgres://a/main"]);
  });
  it("strips inline comments from unquoted values and unwraps quotes", () => {
    fs.writeFileSync(path.join(dir, ".env"), "LAB_DATABASE_URL=postgres://a/lab # mine\nDATABASE_URL='postgres://a/main # kept'\n");
    expect(readLabDatabaseUrl(dir, {})).toMatchObject({ lab: "postgres://a/lab", main: "postgres://a/main # kept" });
  });
  it("returns nothing when there is neither", () => {
    expect(readLabDatabaseUrl(path.join(dir, "missing"), {})).toEqual({ mains: [] });
  });
});

describe("an unreachable Lab database", () => {
  it("fails in plain words instead of hanging", async () => {
    const sockets: net.Socket[] = [];
    const silent = net.createServer((s) => sockets.push(s)); // accepts, never speaks
    await new Promise<void>((r) => silent.listen(0, "127.0.0.1", r));
    const { port } = silent.address() as net.AddressInfo;
    try {
      await expect(sqlTransport(`postgres://u:p@127.0.0.1:${port}/lab`, 300)("select 1", [])).rejects.toThrow(/the database did not answer within/);
    } finally {
      sockets.forEach((s) => s.destroy());
      silent.close();
    }
  });
});

describe("prepareLabDb", () => {
  it("leaves exactly the setup tables, twice in a row", async () => {
    const url = await ensureLocalDb("backstack_lab_test");
    const setup = "create table notes (id serial primary key, text text not null); create table extra_one (id int);";
    for (let i = 0; i < 2; i++) {
      const client = new pg.Client({ connectionString: url });
      await client.connect();
      try {
        await client.query("create table if not exists leftover (id int)");
      } finally {
        await client.end();
      }
      await prepareLabDb(url, setup);
      const { rows } = await sqlTransport(url)("select tablename from pg_tables where schemaname = 'public' order by tablename", []);
      expect(rows.map((r) => r.tablename)).toEqual(["extra_one", "notes"]);
    }
  });
});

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

describe("describeDb", () => {
  it("names the database and host without the password", () => {
    expect(describeDb("postgres://u:secret@Db.Example.com:5432/notes?x=1")).toBe("notes on db.example.com");
  });
});

describe("readLabDatabaseUrl", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lab-env-"));
  it("prefers the environment, then reads the .env file", () => {
    fs.writeFileSync(path.join(dir, ".env"), '# c\nDATABASE_URL="postgres://a/main"\nexport LAB_DATABASE_URL=postgres://a/lab\n');
    expect(readLabDatabaseUrl(dir, {})).toEqual({ main: "postgres://a/main", lab: "postgres://a/lab" });
    expect(readLabDatabaseUrl(dir, { LAB_DATABASE_URL: "postgres://env/lab" })).toEqual({ main: "postgres://a/main", lab: "postgres://env/lab" });
  });
  it("returns nothing when there is neither", () => {
    expect(readLabDatabaseUrl(path.join(dir, "missing"), {})).toEqual({});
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

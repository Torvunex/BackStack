import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import initSqlJs from "sql.js";
import { beforeAll, describe, expect, it } from "vitest";
import type { SqlSpec } from "./schema";
import { checkSql, makeEngine, sqlStatementOk, type SqlEngine } from "./sql";

const require = createRequire(import.meta.url);

const setup = `
CREATE TABLE books (id INTEGER, title TEXT, year INTEGER);
INSERT INTO books VALUES (1, 'Pather Panchali', 1929), (2, 'Gitanjali', 1910), (3, 'Lajja', 1993);
CREATE TABLE orders (id INTEGER, book_id INTEGER, customer TEXT);
INSERT INTO orders VALUES (1, 2, 'Nusrat'), (2, 1, 'Arif'), (3, 2, 'Tania');
`;

const spec: SqlSpec = {
  kind: "sql",
  title: "Books",
  intro: "Query the shelf.",
  setup,
  tasks: [
    { task: "Titles before 1950", answer: "SELECT title FROM books WHERE year < 1950", hint: "Filter with WHERE." },
    { task: "Titles, newest first", answer: "SELECT title FROM books ORDER BY year DESC", hint: "Sort.", ordered: true },
  ],
};

let engine: SqlEngine;
beforeAll(async () => {
  const wasmBinary = readFileSync(require.resolve("sql.js/dist/sql-wasm.wasm"));
  engine = makeEngine(await initSqlJs({ wasmBinary: wasmBinary.buffer as ArrayBuffer }));
});

describe("sqlStatementOk", () => {
  it("accepts SELECT/WITH with comments and one trailing semicolon", () => {
    expect(sqlStatementOk("-- note\nselect 1;")).toBe(true);
    expect(sqlStatementOk("WITH a AS (SELECT 1) SELECT * FROM a")).toBe(true);
  });
  it("rejects other statements and a second statement", () => {
    expect(sqlStatementOk("DELETE FROM books")).toBe(false);
    expect(sqlStatementOk("SELECT 1; SELECT 2")).toBe(false);
    expect(sqlStatementOk("")).toBe(false);
  });
});

describe("checkSql", () => {
  it("passes lowercase with trailing semicolon", () => {
    const r = checkSql(spec, 0, "select title from books where year < 1950;", engine);
    expect(r.ok).toBe(true);
    expect(r.key).toBe("try.sql.ok");
    expect(r.table?.values).toHaveLength(2);
  });
  it("passes with alias, ORDER BY on unordered task, and a comment line", () => {
    const q = "-- my try\nSELECT title AS name FROM books WHERE year < 1950 ORDER BY year DESC";
    expect(checkSql(spec, 0, q, engine).ok).toBe(true);
  });
  it("respects order when the task is ordered", () => {
    expect(checkSql(spec, 1, "SELECT title FROM books ORDER BY year ASC", engine).ok).toBe(false);
    expect(checkSql(spec, 1, "SELECT title FROM books ORDER BY year DESC", engine).ok).toBe(true);
  });
  it("fails an extra column", () => {
    const r = checkSql(spec, 0, "SELECT title, year FROM books WHERE year < 1950", engine);
    expect(r).toMatchObject({ ok: false, key: "try.sql.columns", params: { got: 2, want: 1 } });
  });
  it("reports a column count mismatch with the counts", () => {
    const r = checkSql(spec, 0, "SELECT * FROM books WHERE year < 1950", engine);
    expect(r).toMatchObject({ ok: false, key: "try.sql.columns", params: { got: 3, want: 1 } });
    expect(r.table).toBeDefined();
  });
  it("stops reading a runaway recursive query", () => {
    const q = "WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n) SELECT x FROM n";
    const r = checkSql(spec, 0, q, engine);
    expect(r.ok).toBe(false);
    expect(r.table!.values.length).toBeLessThanOrEqual(1000);
  });
  it("reports a broken model answer instead of throwing", () => {
    const bad: SqlSpec = { ...spec, tasks: [{ task: "x", answer: "SELEC nope", hint: "h" }] };
    const r = checkSql(bad, 0, "SELECT title FROM books", engine);
    expect(r).toMatchObject({ ok: false, key: "try.sql.error" });
    expect(r.error).toBeTruthy();
  });
  it("reports row count mismatch", () => {
    const r = checkSql(spec, 0, "SELECT title FROM books", engine);
    expect(r).toMatchObject({ ok: false, key: "try.sql.count", params: { got: 3, want: 2 } });
    expect(r.table).toBeDefined();
  });
  it("same count but wrong rows gives try.wrong with hint", () => {
    const r = checkSql(spec, 0, "SELECT title FROM books WHERE id > 1", engine);
    expect(r).toMatchObject({ ok: false, key: "try.wrong", hint: "Filter with WHERE." });
  });
  it("rejects non-SELECT and multiple statements", () => {
    expect(checkSql(spec, 0, "DELETE FROM books", engine).key).toBe("try.sql.selectOnly");
    expect(checkSql(spec, 0, "SELECT 1; SELECT 2", engine).key).toBe("try.sql.selectOnly");
  });
  it("treats curly quotes as straight", () => {
    const r = checkSql(spec, 0, "SELECT title FROM books WHERE title = ‘Gitanjali’", engine);
    expect(r.key).not.toBe("try.sql.selectOnly");
    expect(r.error).toBeUndefined();
  });
  it("reports SQL errors", () => {
    const r = checkSql(spec, 0, "SELEC title", engine);
    expect(r.ok).toBe(false);
    expect(r.key).toBe("try.sql.error");
    expect(r.error).toBeTruthy();
  });
  it("empty input", () => {
    expect(checkSql(spec, 0, "  \n ", engine).key).toBe("try.empty");
  });
});

describe("engine", () => {
  it("builds a fresh database per call", () => {
    engine.run("CREATE TABLE t (x); INSERT INTO t VALUES (1);", "SELECT count(*) FROM t");
    const a = engine.run(setup, "SELECT count(*) FROM books");
    const b = engine.run(setup, "SELECT count(*) FROM books");
    expect(a?.values).toEqual([[3]]);
    expect(b?.values).toEqual(a?.values);
  });
});

describe("served wasm", () => {
  it("public copy matches the installed sql.js", () => {
    const pub = readFileSync(fileURLToPath(new URL("../../../public/sql/sql-wasm.wasm", import.meta.url)));
    const installed = readFileSync(require.resolve("sql.js/dist/sql-wasm.wasm"));
    expect(pub.equals(installed)).toBe(true);
  });

  it("browser build wasm is byte-identical to the served one", () => {
    const pub = readFileSync(fileURLToPath(new URL("../../../public/sql/sql-wasm.wasm", import.meta.url)));
    const browser = readFileSync(require.resolve("sql.js/dist/sql-wasm-browser.wasm"));
    expect(pub.equals(browser)).toBe(true);
  });
});

import type { SqlEngine } from "./sql";

let loading: Promise<SqlEngine> | null = null;

/** Loads sql.js on demand (never at page load); the wasm is served from /sql/. Memoised. */
export function loadSqlEngine(): Promise<SqlEngine> {
  loading ??= (async () => {
    const [{ default: initSqlJs }, { makeEngine }] = await Promise.all([import("sql.js"), import("./sql")]);
    // The browser build asks for sql-wasm-browser.wasm, byte-identical to sql-wasm.wasm (see sql.test.ts).
    const SQL = await initSqlJs({ locateFile: () => "/sql/sql-wasm.wasm" });
    return makeEngine(SQL);
  })().catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

import type { SqlJsStatic } from "sql.js";
import { normalizeQuotes, type Feedback } from "./check";
import type { SqlSpec } from "./schema";

export type ResultTable = { columns: string[]; values: unknown[][] };

/** `run` builds a fresh database from `setup` per call; throws Error(message) on SQL errors. */
export type SqlEngine = { run(setup: string, query: string): ResultTable | null };

/** Rows read per query; a runaway recursive query must not freeze the tab. */
const MAX_ROWS = 1000;

export function makeEngine(SQL: SqlJsStatic): SqlEngine {
  return {
    run(setup, query) {
      const db = new SQL.Database();
      try {
        db.exec(setup);
        const stmt = db.prepare(query);
        try {
          const columns = stmt.getColumnNames();
          if (columns.length === 0) return null;
          const values: unknown[][] = [];
          while (values.length < MAX_ROWS && stmt.step()) values.push(stmt.get());
          return { columns, values };
        } finally {
          stmt.free();
        }
      } finally {
        db.close();
      }
    },
  };
}

function stripComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, " ");
}

/** One statement starting with SELECT or WITH, ignoring comments and one trailing `;`. */
export function sqlStatementOk(query: string): boolean {
  const body = stripComments(normalizeQuotes(query)).trim().replace(/;\s*$/, "").trim();
  if (body === "" || body.includes(";")) return false;
  return /^(select|with)\b/i.test(body);
}

const OTHER_STATEMENTS =
  /^(insert|update|delete|drop|create|alter|replace|pragma|attach|detach|vacuum|reindex|analyze|begin|commit|rollback|savepoint|release|values|explain)\b/i;

/** A misspelt first word (SELEC) is left to the engine so the learner sees its error message. */
function rejectedBeforeRunning(query: string): boolean {
  if (sqlStatementOk(query)) return false;
  const body = stripComments(query).trim().replace(/;\s*$/, "").trim();
  return body.includes(";") || OTHER_STATEMENTS.test(body);
}

const rowKey = (row: unknown[]) => JSON.stringify(row);

export function checkSql(
  spec: SqlSpec,
  i: number,
  query: string,
  engine: SqlEngine,
): Feedback & { table?: ResultTable; error?: string } {
  if (query.trim() === "") return { ok: false, key: "try.empty" };
  const q = normalizeQuotes(query);
  if (rejectedBeforeRunning(q)) return { ok: false, key: "try.sql.selectOnly" };

  let got: ResultTable | null;
  try {
    got = engine.run(spec.setup, q);
  } catch (e) {
    return { ok: false, key: "try.sql.error", error: e instanceof Error ? e.message : String(e) };
  }
  if (!got) return { ok: false, key: "try.sql.selectOnly" };

  const task = spec.tasks[i];
  let want: ResultTable;
  try {
    want = engine.run(spec.setup, task.answer) ?? { columns: [], values: [] };
  } catch (e) {
    return { ok: false, key: "try.sql.error", error: e instanceof Error ? e.message : String(e), table: got };
  }
  const wrong = { ok: false as const, key: "try.wrong", hint: task.hint, table: got };

  if (got.columns.length !== want.columns.length) {
    return { ok: false, key: "try.sql.columns", params: { got: got.columns.length, want: want.columns.length }, table: got };
  }
  const a = got.values.map(rowKey);
  const b = want.values.map(rowKey);
  if (!task.ordered) {
    a.sort();
    b.sort();
  }
  if (a.length === b.length && a.every((r, n) => r === b[n])) return { ok: true, key: "try.sql.ok", table: got };
  if (a.length !== b.length) {
    return { ok: false, key: "try.sql.count", params: { got: a.length, want: b.length }, table: got };
  }
  return wrong;
}

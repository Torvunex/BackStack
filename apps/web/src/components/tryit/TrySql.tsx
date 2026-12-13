"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { t } from "@/lib/i18n";
import { checkSql, type ResultTable, type SqlEngine } from "@/lib/tryit/sql";
import { loadSqlEngine } from "@/lib/tryit/sqlEngine";
import type { SqlSpec } from "@/lib/tryit/schema";
import { Card, FeedbackLine, fieldClass, lang } from "./Shared";
import { afterCheck, canShowAnswer, type TryState } from "./tryState";

const fresh: TryState = { wrong: 0, feedback: null };

function Table({ table }: { table: ResultTable }) {
  if (table.values.length === 0) return <p className="mt-3 text-[12.5px] text-subtle">{t(lang, "try.sql.noRows")}</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="border-collapse text-[13px]">
        <thead>
          <tr>
            {table.columns.map((c, n) => (
              <th key={n} className="border border-border bg-surface-2 px-2.5 py-1 text-left font-semibold">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.values.map((row, r) => (
            <tr key={r}>
              {row.map((cell, n) => (
                <td key={n} className="border border-border px-2.5 py-1 font-mono">{cell === null ? "NULL" : String(cell)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A real SQLite database in the page. The engine downloads only when the learner asks for it. */
export function TrySql({ spec }: { spec: SqlSpec }) {
  const id = useId();
  const [phase, setPhase] = useState<"idle" | "loading" | "failed" | "ready">("idle");
  const [engine, setEngine] = useState<SqlEngine | null>(null);
  const [i, setI] = useState(0);
  const [query, setQuery] = useState("");
  const [state, setState] = useState<TryState>(fresh);
  const [table, setTable] = useState<ResultTable | null>(null);
  const [error, setError] = useState<string | undefined>();
  const solved = state.feedback?.ok === true;
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (phase === "ready") box.current?.focus();
  }, [phase]);

  async function start() {
    setPhase("loading");
    try {
      setEngine(await loadSqlEngine());
      setPhase("ready");
    } catch {
      setPhase("failed");
    }
  }

  function check() {
    if (!engine) return;
    const r = checkSql(spec, i, query, engine);
    setState((s) => afterCheck(s, r));
    setTable(r.table ?? null);
    setError(r.error);
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      check();
    }
  };
  function next() {
    setI(i + 1);
    setQuery("");
    setState(fresh);
    setTable(null);
    setError(undefined);
  }

  if (phase !== "ready") {
    return (
      <Card title={spec.title} kind="type">
        <div className="flex flex-col items-start gap-2">
          <p className="font-semibold">{spec.intro}</p>
          <Button variant="primary" size="sm" disabled={phase === "loading"} onClick={start}>
            {t(lang, phase === "failed" ? "try.sql.failed" : phase === "loading" ? "try.sql.loading" : "try.sql.start")}
          </Button>
          <span className="text-[12.5px] text-subtle">{t(lang, "try.sql.size")}</span>
        </div>
      </Card>
    );
  }

  const count = spec.tasks.length;
  return (
    <Card title={spec.title} kind="type">
      <p id={`${id}-task`} className="font-semibold">{spec.tasks[i].task}</p>
      <textarea
        ref={box}
        aria-labelledby={`${id}-task`}
        rows={3}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKey}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        className={`mt-3 ${fieldClass}`}
      />
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={check}>
          {t(lang, "try.sql.run")}
        </Button>
        {canShowAnswer(state) && !solved ? (
          <Button variant="secondary" size="sm" onClick={() => setQuery(spec.tasks[i].answer)}>
            {t(lang, "try.showAnswer")}
          </Button>
        ) : null}
        {solved && i < count - 1 ? (
          <Button variant="secondary" size="sm" onClick={next}>
            {t(lang, "try.nextTask")}
          </Button>
        ) : null}
        <span className="ml-auto text-xs text-subtle">{t(lang, "try.counter", { n: i + 1, total: count })}</span>
      </div>
      <FeedbackLine feedback={state.feedback} error={error} />
      {table ? <Table table={table} /> : null}
    </Card>
  );
}

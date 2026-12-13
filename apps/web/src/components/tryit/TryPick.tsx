"use client";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { t } from "@/lib/i18n";
import type { Feedback } from "@/lib/tryit/check";
import type { PickSpec } from "@/lib/tryit/schema";
import { Card, FeedbackLine, lang } from "./Shared";
import { optionState } from "./tryState";

/** Short questions, one at a time. Picking is the whole interaction: nothing is typed. */
export function TryPick({ spec }: { spec: PickSpec }) {
  const id = useId();
  const [qi, setQi] = useState(0);
  const [bad, setBad] = useState<number | null>(null);
  const [right, setRight] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const q = spec.questions[qi];
  const total = spec.questions.length;

  function pick(i: number) {
    if (right !== null) return;
    if (i === q.answer) {
      setRight(i);
      setBad(null);
      setFeedback({ ok: true, key: "try.right", why: q.why });
    } else {
      setBad(i);
      setFeedback({ ok: false, key: "try.pickWrong" });
    }
  }

  function next() {
    setQi(qi + 1);
    setBad(null);
    setRight(null);
    setFeedback(null);
  }

  return (
    <Card title={spec.title} kind="pick">
      <p id={`${id}-q`} className="font-semibold">{q.q}</p>
      <div role="radiogroup" aria-labelledby={`${id}-q`} className="mt-3 grid gap-2">
        {q.options.map((option, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={optionState(right, bad, i).checked}
            onClick={() => pick(i)}
            className={
              "ring-focus rounded-[10px] border bg-bg px-3 py-2.5 text-left text-sm motion-safe:transition-colors motion-safe:duration-(--dur-fast) " +
              { right: "border-accent", wrong: "border-red-600 dark:border-red-400", idle: "border-border hover:border-subtle" }[
                optionState(right, bad, i).tone
              ]
            }
          >
            {option}
          </button>
        ))}
      </div>
      <FeedbackLine feedback={feedback} />
      <div className="mt-2 flex items-center gap-2">
        {right !== null && qi < total - 1 ? (
          <Button variant="secondary" size="sm" onClick={next}>
            {t(lang, "try.nextQuestion")}
          </Button>
        ) : null}
        <span className="ml-auto text-xs text-subtle">{t(lang, "try.counter", { n: qi + 1, total })}</span>
      </div>
    </Card>
  );
}

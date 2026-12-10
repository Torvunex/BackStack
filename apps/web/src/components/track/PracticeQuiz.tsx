"use client";
import { useId, useState } from "react";
import type { QuizQuestion } from "@backstack/shared";
import { t, type Lang } from "@/lib/i18n";

/** Whether `picked` is the answer, with the explanation either way. */
export function quizFeedback(q: QuizQuestion, picked: number): { correct: boolean; why: string } {
  return { correct: picked === q.answer, why: q.why };
}

function Question({ lang, question, index }: { lang: Lang; question: QuizQuestion; index: number }) {
  const id = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const feedback = picked === null ? null : quizFeedback(question, picked);
  return (
    <li className="mt-6">
      <p id={`${id}-q`} className="font-medium">
        {index + 1}. {question.q}
      </p>
      <div role="radiogroup" aria-labelledby={`${id}-q`} className="mt-2.5 grid gap-1.5">
        {question.options.map((option, i) => (
          <label
            key={i}
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border px-3 py-2 text-sm motion-safe:transition-colors motion-safe:duration-(--dur-fast) hover:bg-surface has-checked:border-border-strong has-checked:bg-surface"
          >
            <input
              type="radio"
              name={`${id}-a`}
              value={i}
              checked={picked === i}
              onChange={() => setPicked(i)}
              className="mt-0.5 accent-current"
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm">
        {feedback ? (
          <>
            <strong className={feedback.correct ? "text-accent-text" : "text-fg"}>
              {t(lang, feedback.correct ? "track.right" : "track.wrong")}
            </strong>{" "}
            <span className="text-muted">{feedback.why}</span>
          </>
        ) : null}
      </p>
    </li>
  );
}

/** An ungraded practice quiz: no score, nothing saved, nothing sent. */
export function PracticeQuiz({ lang, questions }: { lang: Lang; questions: QuizQuestion[] }) {
  if (questions.length === 0) return null;
  return (
    <section className="mt-10 border-t border-border pt-6">
      <h2 className="text-xl font-bold tracking-tight">{t(lang, "track.quizTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t(lang, "track.quizLead")}</p>
      <ol>
        {questions.map((question, i) => (
          <Question key={i} lang={lang} question={question} index={i} />
        ))}
      </ol>
    </section>
  );
}

"use client";
import { useId, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { t } from "@/lib/i18n";
import { checkText, modelAnswer, startText, taskCount, taskText, type TextSpec } from "@/lib/tryit/check";
import { Card, FeedbackLine, fieldClass, lang } from "./Shared";
import { afterCheck, canShowAnswer, type TryState } from "./tryState";

const fresh: TryState = { wrong: 0, feedback: null };

/** Request, route, JSON and cookie exercises: type an answer, checked by meaning. */
export function TryText({ spec }: { spec: TextSpec }) {
  const id = useId();
  const [i, setI] = useState(0);
  const [value, setValue] = useState(() => startText(spec, 0));
  const [state, setState] = useState<TryState>(fresh);
  const count = taskCount(spec);
  const oneLine = spec.kind === "route" || spec.kind === "cookie";
  const solved = state.feedback?.ok === true;

  const check = () => setState((s) => afterCheck(s, checkText(spec, i, value)));
  const onKey = (e: KeyboardEvent) => {
    // One-line fields check on plain Enter; the textarea keeps Ctrl/Cmd+Enter so Enter stays a newline.
    if (e.key === "Enter" && (oneLine || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      check();
    }
  };
  function next() {
    setI(i + 1);
    setValue(startText(spec, i + 1));
    setState(fresh);
  }

  const common = {
    id: `${id}-in`,
    "aria-labelledby": `${id}-task`,
    value,
    onChange: (e: { target: { value: string } }) => setValue(e.target.value),
    onKeyDown: onKey,
    spellCheck: false,
    autoCapitalize: "off",
    autoCorrect: "off",
    autoComplete: "off",
    className: fieldClass,
  } as const;
  const placeholder =
    spec.kind === "cookie"
      ? t(lang, "try.cookie.name", { name: spec.name })
      : spec.kind === "request"
        ? t(lang, "try.request.placeholder")
        : undefined;

  return (
    <Card title={spec.title} kind="type">
      <p id={`${id}-task`} className="font-semibold">{taskText(spec, i)}</p>
      <div className="mt-3">
        {oneLine ? (
          <input {...common} type="text" placeholder={placeholder} />
        ) : (
          <textarea {...common} rows={spec.kind === "json" ? 6 : 3} placeholder={placeholder} />
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={check}>
          {t(lang, "try.check")}
        </Button>
        {canShowAnswer(state) && !solved ? (
          <Button variant="secondary" size="sm" onClick={() => setValue(modelAnswer(spec, i))}>
            {t(lang, "try.showAnswer")}
          </Button>
        ) : null}
        {spec.kind === "json" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setValue(startText(spec, i));
              setState((s) => ({ ...s, feedback: null }));
            }}
          >
            {t(lang, "try.startOver")}
          </Button>
        ) : null}
        {spec.kind === "route" && solved && i < count - 1 ? (
          <Button variant="secondary" size="sm" onClick={next}>
            {t(lang, "try.nextTask")}
          </Button>
        ) : null}
        {spec.kind === "route" ? (
          <span className="ml-auto text-xs text-subtle">{t(lang, "try.counter", { n: i + 1, total: count })}</span>
        ) : null}
      </div>
      <FeedbackLine feedback={state.feedback} />
    </Card>
  );
}

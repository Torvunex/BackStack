"use client";
import { startTransition, useEffect, useRef, useState, ViewTransition, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { EXPERIENCE, GOALS, WEEKLY_TIME, type StartChoice } from "@backstack/shared";
import { Button, PAGE_NAV } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Tag";
import { apiRequest, safeNext } from "@/lib/api";
import { roundedMinutes } from "@/lib/course";
import { t, type Lang } from "@/lib/i18n";
import {
  destination,
  GOAL_OTHER_MAX,
  putBody,
  savesOnSkip,
  startOptions,
  stepOf,
  suggestedStart,
  weeksText,
  type Answers,
} from "@/lib/interview";

const TYPING_MS = 600;
/** Don't hold the learner on a slow or sleeping API: give up on the save and move on. */
const SAVE_TIMEOUT_MS = 8_000;
const QUESTION_KEY = { 1: "goal", 2: "experience", 3: "weeklyTime" } as const;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const stagger = (i: number) => ({ "--i": i }) as CSSProperties;

const botBubble = "w-fit max-w-[85%] rounded-[14px] rounded-tl-[4px] border border-border bg-surface px-3.5 py-2.5 text-sm leading-normal text-fg";
const meBubble = "ml-auto w-fit max-w-[85%] rounded-[14px] rounded-tr-[4px] bg-fg px-3.5 py-2.5 text-sm font-medium leading-normal text-bg";
// Hover lifts 2px with the emerald ring; .press scales in on click. The utility
// transition list keeps transform, shadow and border animating together.
const tappable =
  "ring-focus press lift transition-[transform,box-shadow,border-color] duration-(--dur-fast) ease-(--ease-out) " +
  "not-disabled:hover:border-accent not-disabled:hover:shadow-[0_0_0_3px_rgb(16_185_129/0.15)] disabled:cursor-not-allowed disabled:opacity-60";
const chip = `${tappable} rounded-full border border-border-strong bg-bg px-3.5 py-2 text-[13px] text-[#262626] dark:text-[#d4d4d4]`;

function Bot({ children, i, animate = true }: { children: ReactNode; i?: number; animate?: boolean }) {
  return (
    <div className={`${botBubble} ${animate ? "fade-up" : ""}`} style={i === undefined ? undefined : stagger(i)}>
      {children}
    </div>
  );
}

export interface InterviewProps {
  lang: Lang;
  displayName: string;
  next: string;
  redo: boolean;
  /** The interview was completed before (reached /welcome by hand): Skip keeps those answers. */
  alreadyCompleted?: boolean;
  totalMinutes: number;
  nextLesson?: { slug: string; title: string };
}

export function Interview({ lang, displayName, next, redo, alreadyCompleted = false, totalMinutes, nextLesson }: InterviewProps) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Answers>({});
  const [typing, setTyping] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState("");
  const [leaving, setLeaving] = useState<StartChoice | "skip" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const step = stepOf(answers);
  const busy = leaving !== null;

  useEffect(() => () => clearTimeout(timer.current ?? undefined), []);

  // After each change of step, bring the new question into view and give it focus,
  // so keyboard users continue from the chips (the chip they pressed is gone).
  useEffect(() => {
    if (!moved.current) return;
    const el = activeRef.current;
    if (!el) return;
    el.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    // Don't take focus from something inside the step that already has it (the reopened "Something else" field).
    if (!typing && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
  }, [step, typing]);

  function answer(patch: Answers) {
    if (busy) return;
    clearTimeout(timer.current ?? undefined);
    moved.current = true;
    setOtherOpen(false);
    const nextAnswers = { ...answers, ...patch };
    if (reducedMotion()) {
      // No typing pause under reduced motion: the next question shows at once.
      setAnswers(nextAnswers);
      setTyping(false);
      return;
    }
    // The learner's bubble shows now; the next question crossfades in after a short "typing" pause.
    setAnswers(nextAnswers);
    setTyping(true);
    timer.current = setTimeout(() => startTransition(() => setTyping(false)), TYPING_MS);
  }

  /** Steps back one question by forgetting its answer. */
  function changeAnswer() {
    if (busy || step === 1) return;
    clearTimeout(timer.current ?? undefined);
    moved.current = true;
    const field = QUESTION_KEY[(step - 1) as 1 | 2 | 3];
    startTransition(() => {
      setTyping(false);
      setAnswers((a) => {
        const { [field]: _dropped, ...rest } = a;
        if (field === "goal") delete rest.goalOther;
        return rest;
      });
      if (field === "goal" && answers.goal === "other") setOtherOpen(true);
    });
  }

  function submitOther(e: FormEvent) {
    e.preventDefault();
    const text = otherText.trim();
    answer({ goal: "other", ...(text ? { goalOther: text } : {}) });
  }

  async function finish(choice: StartChoice) {
    if (busy) return;
    setLeaving(choice);
    // A failed or timed-out save still moves on: the row already has offered_at, so the learner is not sent back here.
    await apiRequest("/api/v1/onboarding", {
      method: "PUT",
      body: putBody(answers, "completed", choice),
      signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
    }).catch(() => null);
    router.push(destination(choice, next), { transitionTypes: [PAGE_NAV] });
  }

  async function skip() {
    if (busy) return;
    clearTimeout(timer.current ?? undefined);
    setLeaving("skip");
    if (savesOnSkip({ redo, alreadyCompleted })) {
      await apiRequest("/api/v1/onboarding", {
        method: "PUT",
        body: putBody(answers, "skipped"),
        signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
      }).catch(() => null);
    }
    router.push(safeNext(next), { transitionTypes: [PAGE_NAV] });
  }

  const answerLabel = (s: 1 | 2 | 3) => {
    if (s === 1) {
      if (answers.goal === "other") return answers.goalOther || t(lang, "welcome.goalOther.answer");
      return t(lang, `welcome.goal.${answers.goal}`);
    }
    return s === 2 ? t(lang, `welcome.experience.${answers.experience}`) : t(lang, `welcome.weeklyTime.${answers.weeklyTime}`);
  };
  const question = (s: 1 | 2 | 3) => t(lang, `welcome.q.${QUESTION_KEY[s]}`);

  // Questions already answered, each followed by the learner's answer.
  const answered = ([1, 2, 3] as const).filter((s) => s < step);
  const activeKey = typing ? "typing" : `step-${step}`;

  return (
    <div className="mx-auto max-w-[520px]">
      <header>
        <div className="flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-[0.06em] text-subtle">
          <h1>{t(lang, step === 4 ? "welcome.almostDone" : "welcome.title")}</h1>
          <div className="flex items-center gap-2">
            <span>{t(lang, "welcome.step", { n: step })}</span>
            <span aria-hidden="true">·</span>
            <Button variant="quiet" size="sm" className="-mr-3 uppercase tracking-[0.06em] text-[11px]" loading={leaving === "skip"} disabled={busy} onClick={skip}>
              {t(lang, "welcome.skip")}
            </Button>
          </div>
        </div>
        <div
          role="progressbar"
          aria-label={t(lang, "welcome.title")}
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={step}
          className="mt-2 mb-5 h-[3px] overflow-hidden rounded-full bg-border"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-(--dur-slow) ease-(--ease-out) motion-reduce:transition-none"
            style={{ width: `${step * 25}%` }}
          />
        </div>
      </header>

      <div role="log" aria-live="polite" className="flex flex-col gap-2">
        <Bot i={0}>{t(lang, redo ? "welcome.hiAgain" : "welcome.hi", { name: displayName })}</Bot>
        <Bot i={1}>{t(lang, "welcome.intro")}</Bot>
        {answered.map((s) => (
          <div key={s} className="flex flex-col gap-2">
            {/* Re-mounted from the active block without animation, so it stays put. */}
            <Bot animate={false}>
              <b className="font-semibold">{question(s)}</b>
            </Bot>
            <div className="fade-up flex flex-col items-end gap-1">
              <div className={meBubble}>{answerLabel(s)}</div>
              {s === step - 1 ? (
                <button
                  type="button"
                  onClick={changeAnswer}
                  disabled={busy}
                  className="ring-focus rounded px-1 text-xs text-muted transition-colors hover:text-fg disabled:opacity-60"
                >
                  {t(lang, "welcome.change")}
                </button>
              ) : null}
            </div>
          </div>
        ))}

        {/* The step's own content; swapping it (typing -> question) crossfades. The
            layout's reduced-motion rule turns every view-transition animation off. */}
        <ViewTransition key={activeKey} enter="page" exit="page" default="none">
          <div ref={activeRef} tabIndex={-1} className="flex flex-col gap-2 outline-none">
            {typing ? (
              <div className={`${botBubble} fade-up inline-flex gap-1 py-3.5`} aria-hidden="true">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="size-1.5 rounded-full bg-subtle motion-safe:animate-pulse" style={{ animationDelay: `${d * 150}ms` }} />
                ))}
              </div>
            ) : step === 4 ? (
              <StartStep
                lang={lang}
                displayName={displayName}
                answers={answers}
                answerLabel={answerLabel}
                totalMinutes={totalMinutes}
                nextLesson={nextLesson}
                leaving={leaving}
                onChoose={finish}
              />
            ) : (
              <>
                <Bot i={step === 1 ? 2 : 0}>
                  <b className="font-semibold">{question(step)}</b>
                </Bot>
                <div
                  role="group"
                  aria-label={question(step)}
                  className="fade-up mt-1 flex flex-wrap gap-2"
                  style={stagger(step === 1 ? 3 : 1)}
                >
                  {step === 1
                    ? GOALS.map((g) =>
                        g === "other" ? (
                          <button
                            key={g}
                            type="button"
                            className={chip}
                            disabled={busy}
                            aria-expanded={otherOpen}
                            onClick={() => setOtherOpen(true)}
                          >
                            {t(lang, "welcome.goal.other")}
                          </button>
                        ) : (
                          <button key={g} type="button" className={chip} disabled={busy} onClick={() => answer({ goal: g })}>
                            {t(lang, `welcome.goal.${g}`)}
                          </button>
                        ),
                      )
                    : (step === 2 ? EXPERIENCE : WEEKLY_TIME).map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={chip}
                          disabled={busy}
                          onClick={() => answer(step === 2 ? { experience: v as Answers["experience"] } : { weeklyTime: v as Answers["weeklyTime"] })}
                        >
                          {t(lang, `welcome.${QUESTION_KEY[step]}.${v}`)}
                        </button>
                      ))}
                </div>
                {step === 1 && otherOpen ? (
                  <form onSubmit={submitOther} className="fade-up mt-2 flex flex-col gap-2">
                    <label htmlFor="goal-other" className="text-[13px] text-muted">
                      {t(lang, "welcome.goalOther.label")}
                    </label>
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <input
                          id="goal-other"
                          autoFocus
                          maxLength={GOAL_OTHER_MAX}
                          value={otherText}
                          onChange={(e) => setOtherText(e.target.value)}
                          aria-describedby="goal-other-count"
                          className="ring-focus h-10 w-full rounded-[10px] border border-border-strong bg-bg px-3 text-sm text-fg"
                        />
                        <p id="goal-other-count" className="mt-1 text-right text-[11px] text-subtle">
                          {otherText.length} / {GOAL_OTHER_MAX}
                        </p>
                      </div>
                      <Button type="submit" variant="primary" disabled={busy}>
                        {t(lang, "welcome.goalOther.send")}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </>
            )}
          </div>
        </ViewTransition>
      </div>
    </div>
  );
}

function StartStep({
  lang,
  displayName,
  answers,
  answerLabel,
  totalMinutes,
  nextLesson,
  leaving,
  onChoose,
}: {
  lang: Lang;
  displayName: string;
  answers: Answers;
  answerLabel: (s: 1 | 2 | 3) => string;
  totalMinutes: number;
  nextLesson?: { slug: string; title: string };
  leaving: StartChoice | "skip" | null;
  onChoose: (choice: StartChoice) => void;
}) {
  const suggested = suggestedStart(answers.experience, nextLesson?.slug);
  const minutes = roundedMinutes(totalMinutes);
  return (
    <>
      <Bot i={0}>{t(lang, "welcome.thanks", { name: displayName })}</Bot>
      <Bot i={1}>
        <span className="text-muted">{t(lang, "welcome.recap.goal")}</span> {answerLabel(1)} ·{" "}
        <span className="text-muted">{t(lang, "welcome.recap.experience")}</span> {answerLabel(2)} ·{" "}
        <span className="text-muted">{t(lang, "welcome.recap.weeklyTime")}</span> {answerLabel(3)}
        {minutes > 0 && answers.weeklyTime ? (
          <span className="mt-1 block text-muted">
            {t(lang, "welcome.estimate", { minutes, weeks: weeksText(totalMinutes, answers.weeklyTime, lang) })}
          </span>
        ) : null}
      </Bot>
      <Bot i={2}>
        <b className="font-semibold">{t(lang, "welcome.q.start")}</b>
      </Bot>
      <div className="mt-2 grid gap-2.5">
        {startOptions(nextLesson, lang).map((o, i) => {
          const isSuggested = o.choice === suggested;
          return (
            <button
              key={o.choice}
              type="button"
              disabled={leaving !== null}
              aria-busy={leaving === o.choice || undefined}
              onClick={() => onChoose(o.choice)}
              className={`${tappable} fade-up block w-full rounded-xl border bg-surface px-4 py-3.5 text-left aria-busy:cursor-wait ${
                isSuggested ? "border-fg" : "border-border-strong"
              }`}
              style={stagger(3 + i)}
            >
              <span className="flex items-center justify-between gap-2 text-[15px] font-semibold text-fg">
                {o.title}
                {isSuggested ? <Tag tone="suggested">{t(lang, "tag.suggested")}</Tag> : null}
              </span>
              <span className="mt-1 block text-[13px] leading-snug text-muted">{o.body}</span>
            </button>
          );
        })}
      </div>
      <p className="fade-up mt-2 text-center text-xs text-subtle" style={stagger(6)}>
        {t(lang, "welcome.later")}
      </p>
    </>
  );
}

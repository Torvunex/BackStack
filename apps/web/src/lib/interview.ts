import type { Experience, Goal, OnboardingPut, StartChoice, WeeklyTime } from "@backstack/shared";
import { safeNext } from "./api";
import { t, type Lang } from "./i18n";

/** What the learner has answered so far; a field is set once its question is answered. */
export type Answers = { goal?: Goal; goalOther?: string; experience?: Experience; weeklyTime?: WeeklyTime };
export type Step = 1 | 2 | 3 | 4;

export const GOAL_OTHER_MAX = 200;

/** The step on screen: the first unanswered question, or 4 (the start choice) once all three are in. */
export function stepOf(answers: Answers): Step {
  if (!answers.goal) return 1;
  if (!answers.experience) return 2;
  if (!answers.weeklyTime) return 3;
  return 4;
}

/** Which start option to mark; `nextLesson` (the lesson they were opening) always wins. */
export function suggestedStart(experience?: Experience, nextLesson?: string): StartChoice | null {
  if (nextLesson) return "continue";
  if (experience === "none" || experience === "little") return "first";
  if (experience === "programs" || experience === "built-app") return "skip";
  return null;
}

export interface StartOption {
  choice: StartChoice;
  title: string;
  body: string;
}

/** The three start cards; "first" becomes "Continue to <title>" when the learner was opening a lesson. */
export function startOptions(nextLesson?: { slug: string; title: string }, lang: Lang = "en"): StartOption[] {
  const card = (choice: StartChoice, params?: Record<string, string>): StartOption => ({
    choice,
    title: t(lang, `welcome.start.${choice}.title`, params),
    body: t(lang, `welcome.start.${choice}.body`),
  });
  return [nextLesson ? card("continue", { title: nextLesson.title }) : card("first"), card("skip"), card("look")];
}

/** Where each start choice goes. "continue" returns to `next`, kept on this site. */
export function destination(choice: StartChoice, next?: string | null): string {
  switch (choice) {
    case "first":
      return "/learn/00-welcome";
    case "skip":
      return "/learn?mode=skip";
    case "look":
      return "/learn";
    case "continue":
      return safeNext(next);
  }
}

// The low end of each answer, so the estimate never promises too much.
const MINUTES_PER_WEEK: Record<WeeklyTime, number> = { "1h": 60, "2-4h": 120, "5h+": 300 };

/** "about 2 weeks at an hour a week", or "under a week at …" when it fits in one week. */
export function weeksText(minutes: number, weeklyTime: WeeklyTime, lang: Lang = "en"): string {
  const pace = t(lang, `welcome.pace.${weeklyTime}`);
  const weeks = Math.ceil(minutes / MINUTES_PER_WEEK[weeklyTime]);
  return weeks <= 1 ? t(lang, "welcome.weeks.under", { pace }) : t(lang, "welcome.weeks.about", { n: weeks, pace });
}

/**
 * Whether Skip should save a "skipped" row. On a redo, or after the interview was already
 * completed, skipping keeps the answers saved last time instead of overwriting them with fewer.
 */
export const savesOnSkip = ({ redo, alreadyCompleted }: { redo: boolean; alreadyCompleted: boolean }) =>
  !redo && !alreadyCompleted;

/** Body for PUT /api/v1/onboarding: only answered fields; the free text only with goal "other". */
export function putBody(answers: Answers, status: OnboardingPut["status"], startChoice?: StartChoice): OnboardingPut {
  const goalOther = answers.goal === "other" ? answers.goalOther?.trim().slice(0, GOAL_OTHER_MAX) : undefined;
  return {
    status,
    ...(answers.goal ? { goal: answers.goal } : {}),
    ...(goalOther ? { goalOther } : {}),
    ...(answers.experience ? { experience: answers.experience } : {}),
    ...(answers.weeklyTime ? { weeklyTime: answers.weeklyTime } : {}),
    ...(startChoice ? { startChoice } : {}),
  };
}

/** A saved answer as readable text for the profile page; the "other" goal shows what the learner typed. */
export function answerLabel(
  field: "goal" | "experience" | "weeklyTime",
  value: string | null,
  goalOther?: string | null,
  lang: Lang = "en",
): string {
  if (!value) return t(lang, "profile.notAnswered");
  if (field === "goal" && value === "other" && goalOther) return goalOther;
  return t(lang, field === "goal" && value === "other" ? "welcome.goalOther.answer" : `welcome.${field}.${value}`);
}

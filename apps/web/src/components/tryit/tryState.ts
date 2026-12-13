import type { Feedback } from "@/lib/tryit/check";

export type TryState = { wrong: number; feedback: Feedback | null };

/** The state after a check. An empty input is not a wrong answer, so it never counts toward "Show answer". */
export function afterCheck(s: TryState, f: Feedback): TryState {
  const counts = !f.ok && f.key !== "try.empty";
  return { wrong: s.wrong + (counts ? 1 : 0), feedback: f };
}

export const canShowAnswer = (s: TryState) => s.wrong >= 2;

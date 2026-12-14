import type { LessonMeta } from "@backstack/shared";
import type { Session } from "./access";
import { nextUp } from "./course";
import type { Progress } from "./session";

export interface HeroAction {
  key: string;
  params?: Record<string, string>;
  href: string;
}

/** The hero's one primary button: sign up, continue, review, or (when we cannot tell) start. */
export function heroAction(session: Session, progress: Progress | null, lessons: LessonMeta[]): HeroAction {
  if (session.status === "signedOut") return { key: "home.getStarted", href: `/register?next=${encodeURIComponent("/learn")}` };
  if (session.status === "unknown" || !progress) return { key: "home.start", href: "/learn" };
  const next = nextUp(lessons, progress.completed, progress.skipped);
  if (!next) return { key: "home.review", href: "/learn" };
  return { key: "sidebar.continue", params: { title: next.title.en }, href: `/learn/${next.slug}` };
}

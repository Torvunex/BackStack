import { safeNext, type ApiUser } from "./api";

export type Session =
  | { status: "signedIn"; user: ApiUser }
  | { status: "signedOut" }
  | { status: "unknown" };

/** Lessons readable without signing in. */
export const FREE_LESSONS = ["00-welcome"];

export const isFree = (slug: string) => FREE_LESSONS.includes(slug);

/** `waking` = the API could not be reached, so we cannot tell signed-in from signed-out. */
export function lessonGate(session: Session, slug: string): "allow" | "login" | "waking" {
  if (isFree(slug)) return "allow";
  if (session.status === "signedIn") return "allow";
  return session.status === "unknown" ? "waking" : "login";
}

export const loginHref = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export function welcomeRedirect(session: Session, next: string): string | null {
  if (session.status !== "signedIn" || session.user.onboarded) return null;
  return `/welcome?next=${encodeURIComponent(safeNext(next))}`;
}

/** Where to send someone right after signing in or registering: new users go through /welcome first. */
export function afterAuthPath(user: { onboarded: boolean }, next?: string): string {
  const target = safeNext(next);
  return user.onboarded ? target : `/welcome?next=${encodeURIComponent(target)}`;
}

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

/** Where a lesson link goes: signed-out visitors are sent to sign in first, except on free lessons. */
export const lessonLink = (slug: string, signedOut: boolean) =>
  signedOut && !isFree(slug) ? loginHref(`/learn/${slug}`) : `/learn/${slug}`;

/** Pages where coming back after signing in makes no sense, so the links carry no `next`. */
const NO_NEXT_PATHS = ["/", "/login", "/register", "/forgot-password", "/reset-password"];

/** Sign-up and sign-in links that bring the visitor back to `pathname` afterwards. */
export function authLinks(pathname: string | null): { register: string; login: string } {
  if (!pathname || NO_NEXT_PATHS.includes(pathname)) return { register: "/register", login: "/login" };
  return { register: `/register?next=${encodeURIComponent(pathname)}`, login: loginHref(pathname) };
}

/** Only an explicit `onboarded: false` counts: an older API that omits the field must not loop users to /welcome. */
const needsWelcome = (user: { onboarded?: boolean }) => user.onboarded === false;

export function welcomeRedirect(session: Session, next: string): string | null {
  if (session.status !== "signedIn" || !needsWelcome(session.user)) return null;
  return `/welcome?next=${encodeURIComponent(safeNext(next))}`;
}

/** Where to send someone right after signing in or registering: new users go through /welcome first. */
export function afterAuthPath(user: { onboarded?: boolean }, next?: string): string {
  const target = safeNext(next);
  return needsWelcome(user) ? `/welcome?next=${encodeURIComponent(target)}` : target;
}

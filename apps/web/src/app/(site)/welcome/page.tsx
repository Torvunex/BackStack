import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { listLessonsOrEmpty } from "@/lib/content";
import { courseMinutes } from "@/lib/course";
import { getPrefs } from "@/lib/prefsServer";
import { getOnboarding, getSession } from "@/lib/session";
import { loginHref } from "@/lib/access";
import { safeNext, SERVER_API_URL } from "@/lib/api";
import { WakingUp } from "@/components/WakingUp";
import { Interview } from "./Interview";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Welcome", robots: NO_INDEX };

const OFFERED_TIMEOUT_MS = 5_000;

/** Creates the onboarding row (offered_at) so the learner is never sent here again. Failure is ignored. */
async function markOffered() {
  const token = (await cookies()).get("bs_session")?.value;
  if (!token) return;
  await fetch(`${SERVER_API_URL}/api/v1/onboarding/offered`, {
    method: "POST",
    headers: { cookie: `bs_session=${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(OFFERED_TIMEOUT_MS),
  }).catch(() => null);
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Welcome({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; redo?: string | string[] }>;
}) {
  const [params, session] = await Promise.all([searchParams, getSession()]);
  const rawNext = one(params.next);
  // Signed out: come back here afterwards, keeping where the learner was going.
  if (session.status === "signedOut") {
    redirect(loginHref(`/welcome${rawNext ? `?next=${encodeURIComponent(safeNext(rawNext))}` : ""}`));
  }
  if (session.status === "unknown") return <WakingUp lang={(await getPrefs()).lang} />;

  const next = safeNext(rawNext);
  const [{ lang }, lessons, saved] = await Promise.all([getPrefs(), listLessonsOrEmpty(), getOnboarding(), markOffered()]);
  // Reached /welcome by hand after finishing it: Skip must not wipe the saved answers.
  const alreadyCompleted = saved.status === "ok" && !!saved.onboarding?.completedAt;

  // Arrived from a lesson: offer "Continue to <title>" instead of the first lesson.
  const slug = /^\/learn\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(next)?.[1];
  const lesson = slug ? lessons.find((l) => l.slug === slug) : undefined;
  const nextLesson = lesson ? { slug: lesson.slug, title: lesson.title.en } : undefined;

  return (
    <Interview
      lang={lang}
      displayName={session.user.displayName}
      next={next}
      redo={one(params.redo) === "1"}
      alreadyCompleted={alreadyCompleted}
      totalMinutes={courseMinutes(lessons)}
      nextLesson={nextLesson}
    />
  );
}

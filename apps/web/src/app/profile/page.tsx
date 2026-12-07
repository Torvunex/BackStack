import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { Experience, Goal, StartChoice, WeeklyTime } from "@backstack/shared";
import { getPrefs } from "@/lib/prefsServer";
import { getSession } from "@/lib/session";
import { loginHref } from "@/lib/access";
import { SERVER_API_URL } from "@/lib/api";
import { answerLabel } from "@/lib/interview";
import { t, type Lang } from "@/lib/i18n";
import { WakingUp } from "@/components/WakingUp";
import { Button } from "@/components/ui/Button";
import { ChangePasswordForm } from "./ChangePasswordForm";

const ONBOARDING_TIMEOUT_MS = 5_000;

interface SavedOnboarding {
  goal: Goal | null;
  goalOther: string | null;
  experience: Experience | null;
  weeklyTime: WeeklyTime | null;
  startChoice: StartChoice | null;
  offeredAt: string | null;
  completedAt: string | null;
  skippedAt: string | null;
}

/** The saved interview answers, or null when there are none (or the API cannot say). */
async function getOnboarding(): Promise<SavedOnboarding | null> {
  const token = (await cookies()).get("bs_session")?.value;
  if (!token) return null;
  try {
    const res = await fetch(`${SERVER_API_URL}/api/v1/onboarding`, {
      headers: { cookie: `bs_session=${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(ONBOARDING_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { onboarding: SavedOnboarding | null }).onboarding;
  } catch {
    return null;
  }
}

const heading = "text-sm font-semibold uppercase tracking-wide text-subtle";
const card = "rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-sm";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 text-sm text-subtle">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

export default async function Profile() {
  const [session, { lang }] = await Promise.all([getSession(), getPrefs()]);
  if (session.status === "signedOut") redirect(loginHref("/profile"));
  if (session.status === "unknown") return <WakingUp />;
  const { user } = session;
  const onboarding = await getOnboarding();

  const skipped = onboarding?.skippedAt
    ? t(lang, "profile.skippedOn", { date: new Date(onboarding.skippedAt).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium", timeZone: "UTC" }) })
    : null;
  const answer = (field: "goal" | "experience" | "weeklyTime") =>
    answerLabel(field, onboarding?.[field] ?? null, onboarding?.goalOther, lang as Lang);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">{t(lang, "profile.title")}</h1>
      <section className={card}>
        <dl className="divide-y divide-border">
          <Row label={t(lang, "profile.name")}>{user.displayName}</Row>
          <Row label={t(lang, "profile.email")}>{user.email}</Row>
          <Row label={t(lang, "profile.xp")}>{user.xp}</Row>
        </dl>
      </section>
      <section className={card}>
        <h2 className={heading}>{t(lang, "profile.answers")}</h2>
        {skipped ? <p className="mt-2 text-sm text-subtle">{skipped}</p> : null}
        <dl className="mt-2 divide-y divide-border">
          <Row label={t(lang, "profile.goal")}>{answer("goal")}</Row>
          <Row label={t(lang, "profile.experience")}>{answer("experience")}</Row>
          <Row label={t(lang, "profile.weeklyTime")}>{answer("weeklyTime")}</Row>
        </dl>
        <div className="mt-4">
          <Button variant="secondary" href="/welcome?redo=1">{t(lang, "profile.redo")}</Button>
        </div>
      </section>
      <section className={card}>
        <h2 className={heading}>{t(lang, "profile.passwordTitle")}</h2>
        <div className="mt-4">
          <ChangePasswordForm lang={lang} />
        </div>
      </section>
    </div>
  );
}

import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/prefsServer";
import { getOnboarding, getSession } from "@/lib/session";
import { loginHref } from "@/lib/access";
import { answerLabel } from "@/lib/interview";
import { t, type Lang } from "@/lib/i18n";
import { WakingUp } from "@/components/WakingUp";
import { Button } from "@/components/ui/Button";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { DeleteAccountForm } from "./DeleteAccountForm";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Your profile", robots: NO_INDEX };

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
  if (session.status === "unknown") return <WakingUp lang={lang} />;
  const { user } = session;
  const saved = await getOnboarding();
  // A failed fetch must not read as "Not answered": say we couldn't load them instead.
  const onboarding = saved.status === "ok" ? saved.onboarding : null;

  const skipped = onboarding?.skippedAt
    ? t(lang, "profile.skippedOn", { date: new Date(onboarding.skippedAt).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" }) })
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
        </dl>
      </section>
      <section className={card}>
        <h2 className={heading}>{t(lang, "profile.answers")}</h2>
        {saved.status === "unavailable" ? (
          <p className="mt-2 text-sm text-muted">{t(lang, "profile.answersUnavailable")}</p>
        ) : (
          <>
            {skipped ? <p className="mt-2 text-sm text-subtle">{skipped}</p> : null}
            <dl className="mt-2 divide-y divide-border">
              <Row label={t(lang, "profile.goal")}>{answer("goal")}</Row>
              <Row label={t(lang, "profile.experience")}>{answer("experience")}</Row>
              <Row label={t(lang, "profile.weeklyTime")}>{answer("weeklyTime")}</Row>
            </dl>
          </>
        )}
        <div className="mt-4">
          <Button variant="secondary" href="/welcome?redo=1">{t(lang, "profile.redo")}</Button>
        </div>
      </section>
      <section id="password" className={card}>
        <h2 className={heading}>{t(lang, "profile.passwordTitle")}</h2>
        <div className="mt-4">
          <ChangePasswordForm lang={lang} />
        </div>
      </section>
      <section id="delete" className={card}>
        <h2 className={heading}>{t(lang, "profile.deleteTitle")}</h2>
        <p className="mt-2 text-sm text-muted">{t(lang, "profile.deleteLead")}</p>
        <div className="mt-4">
          <DeleteAccountForm lang={lang} />
        </div>
      </section>
    </div>
  );
}

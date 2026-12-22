import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/prefsServer";
import { getSession } from "@/lib/session";
import { getLabDevices, getLabPasses } from "@/lib/lab";
import { lessonGate, loginHref, welcomeRedirect } from "@/lib/access";
import { t } from "@/lib/i18n";
import { WakingUp } from "@/components/WakingUp";
import { Button } from "@/components/ui/Button";
import { ChallengeList } from "@/components/lab/ChallengeList";
import { Devices } from "@/components/lab/Devices";
import { LabProgress } from "@/components/lab/LabProgress";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Lab", description: "Challenges your own server has to pass, checked on your computer." };

const HOW_STEPS = ["lab.how1", "lab.how2", "lab.how3"];

export default async function LabPage() {
  const session = await getSession();
  const here = "/lab";
  const gate = lessonGate(session, "lab");
  if (gate === "login") redirect(loginHref(here));
  if (gate === "waking") return <WakingUp lang={(await getPrefs()).lang} />;
  const welcome = welcomeRedirect(session, here);
  if (welcome) redirect(welcome);

  const [{ lang }, passes, devices] = await Promise.all([getPrefs(), getLabPasses(), getLabDevices()]);
  const passed = passes.status === "ok" ? passes.items.map((p) => p.challenge) : [];

  return (
    <section className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-[26px] font-bold text-fg">{t(lang, "lab.title")}</h1>
        <Button variant="secondary" size="sm" href="/lab/link">
          {t(lang, "lab.linkComputer")}
        </Button>
      </div>
      <p className="mt-1.5 text-sm text-muted">{t(lang, "lab.intro")}</p>

      {passes.status === "unavailable" ? (
        <p role="status" className="mt-6 rounded-lg border border-border-strong px-3.5 py-2.5 text-sm text-muted">
          {t(lang, "lab.passesUnavailable")}
        </p>
      ) : (
        <LabProgress lang={lang} passed={passed} />
      )}

      <section aria-labelledby="lab-how" className="mt-8">
        <h2 id="lab-how" className="sr-only">{t(lang, "lab.howTitle")}</h2>
        <ol className="grid gap-2 sm:grid-cols-3">
          {HOW_STEPS.map((key, i) => (
            <li key={key} className="flex gap-2.5 rounded-lg border border-border px-3 py-2.5 text-[13px] leading-snug text-muted">
              <span aria-hidden="true" className="font-mono text-accent-text">{i + 1}</span>
              <span>{t(lang, key)}</span>
            </li>
          ))}
        </ol>
      </section>

      <h2 className="mt-8 text-lg font-semibold tracking-tight">{t(lang, "lab.challengesTitle")}</h2>
      <ChallengeList lang={lang} passed={passed} />

      {devices.status === "unavailable" ? (
        <p role="status" className="mt-8 text-sm text-muted">
          {t(lang, "lab.devicesUnavailable")}
        </p>
      ) : devices.items.length > 0 ? (
        <>
          <h2 className="mt-8 text-lg font-semibold tracking-tight">{t(lang, "lab.devicesTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t(lang, "lab.devicesLead")}</p>
          <Devices lang={lang} devices={devices.items} />
        </>
      ) : null}
    </section>
  );
}

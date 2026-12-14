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

      <h2 className="mt-8 text-lg font-semibold tracking-tight">{t(lang, "lab.howTitle")}</h2>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted marker:text-subtle">
        {HOW_STEPS.map((key) => (
          <li key={key}>{t(lang, key)}</li>
        ))}
      </ol>

      <h2 className="mt-8 text-lg font-semibold tracking-tight">{t(lang, "lab.challengesTitle")}</h2>
      {passes.status === "unavailable" ? (
        <p role="status" className="mt-3 rounded-lg border border-border-strong px-3.5 py-2.5 text-sm text-muted">
          {t(lang, "lab.passesUnavailable")}
        </p>
      ) : null}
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

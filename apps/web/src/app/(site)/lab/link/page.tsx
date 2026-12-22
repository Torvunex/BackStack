import { redirect } from "next/navigation";
import { getPrefs } from "@/lib/prefsServer";
import { getSession } from "@/lib/session";
import { lessonGate, loginHref, welcomeRedirect } from "@/lib/access";
import { t } from "@/lib/i18n";
import { WakingUp } from "@/components/WakingUp";
import { LinkForm } from "@/components/lab/LinkForm";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Link this computer", robots: NO_INDEX };

export default async function LabLinkPage() {
  const session = await getSession();
  const here = "/lab/link";
  const gate = lessonGate(session, "lab");
  if (gate === "login") redirect(loginHref(here));
  if (gate === "waking") return <WakingUp lang={(await getPrefs()).lang} />;
  const welcome = welcomeRedirect(session, here);
  if (welcome) redirect(welcome);

  const { lang } = await getPrefs();
  return (
    <section className="mx-auto max-w-[68ch]">
      <h1 className="text-[26px] font-bold text-fg">{t(lang, "lab.linkTitle")}</h1>
      <p className="mt-1.5 text-sm text-muted">{t(lang, "lab.linkLead")}</p>
      <LinkForm lang={lang} />
    </section>
  );
}

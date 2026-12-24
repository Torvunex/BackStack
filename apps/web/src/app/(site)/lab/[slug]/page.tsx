import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getChallenge } from "@backstack/challenges";
import { getPrefs } from "@/lib/prefsServer";
import { getSession, getTrack } from "@/lib/session";
import { getLabDevices, getLabPasses, getLabRun } from "@/lib/lab";
import { lessonGate, loginHref, welcomeRedirect } from "@/lib/access";
import { t } from "@/lib/i18n";
import { WakingUp } from "@/components/WakingUp";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { ChallengeStatement } from "@/components/lab/ChallengeStatement";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const challenge = getChallenge((await params).slug);
  return challenge ? { title: challenge.title } : {};
}

export default async function LabChallengePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getSession();
  const here = `/lab/${slug}`;
  const gate = lessonGate(session, "lab");
  if (gate === "login") redirect(loginHref(here));
  if (gate === "waking") return <WakingUp lang={(await getPrefs()).lang} />;
  const welcome = welcomeRedirect(session, here);
  if (welcome) redirect(welcome);

  const challenge = getChallenge(slug);
  if (!challenge) notFound();

  const [{ lang }, track, passes, devices, labRun] = await Promise.all([getPrefs(), getTrack(), getLabPasses(), getLabDevices(), getLabRun(slug)]);
  const deviceName = devices.status === "ok" ? (devices.items[0]?.name ?? null) : null;
  const passedAt = passes.status === "ok" ? (passes.items.find((p) => p.challenge === slug)?.passedAt ?? null) : null;

  return (
    <div className="mx-auto max-w-[68ch]">
      <Link href="/lab" transitionTypes={[PAGE_NAV]} className="ring-focus inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
        <Icon name="arrow" className="size-3.5 rotate-180" />
        {t(lang, "lab.back")}
      </Link>
      {passes.status === "unavailable" ? (
        <p role="status" className="mt-4 rounded-lg border border-border-strong px-3.5 py-2.5 text-sm text-muted">
          {t(lang, "lab.passesUnavailable")}
        </p>
      ) : null}
      <ChallengeStatement
        lang={lang}
        challenge={challenge}
        track={track === "node" || track === "python" ? track : null}
        passedAt={passedAt}
        deviceName={deviceName}
        initialRun={labRun.run}
        initialNow={labRun.now}
      />
    </div>
  );
}

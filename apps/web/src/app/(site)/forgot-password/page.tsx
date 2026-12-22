import { SERVER_API_URL } from "@/lib/api";
import { getPrefs } from "@/lib/prefsServer";
import { t } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { ForgotForm } from "./ForgotForm";
import type { Metadata } from "next";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Reset your password", robots: NO_INDEX };

/** Reset is available only when the API can send mail; an unreachable API counts as unavailable. */
async function resetAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${SERVER_API_URL}/api/v1/auth/password/status`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { resetAvailable?: boolean };
    return data.resetAvailable === true;
  } catch {
    return false;
  }
}

export default async function ForgotPassword() {
  const [{ lang }, available] = await Promise.all([getPrefs(), resetAvailable()]);
  if (available) return <ForgotForm lang={lang} />;
  return (
    <div className="mx-auto mt-6 max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-sm">
      <h1 className="text-2xl font-bold tracking-tight">{t(lang, "auth.forgotTitle")}</h1>
      <p role="status" className="text-sm text-muted">{t(lang, "auth.forgotUnavailable")}</p>
      <Button variant="secondary" href="/login">{t(lang, "auth.backToSignIn")}</Button>
    </div>
  );
}

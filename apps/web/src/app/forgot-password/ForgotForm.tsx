"use client";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { fieldClass } from "@/components/AuthForm";
import { Button } from "@/components/ui/Button";

export function ForgotForm({ lang }: { lang: Lang }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get("email");
    setBusy(true);
    setError(null);
    const res = await apiRequest("/api/v1/auth/password/forgot", { method: "POST", body: { email } }).catch(() => null);
    setBusy(false);
    if (res?.status === 202) return setSent(true);
    if (res?.status === 503) return setError(t(lang, "auth.forgotUnavailable"));
    if (res?.status === 400) return setError(t(lang, "auth.error.input"));
    if (res?.status === 429) return setError(t(lang, "auth.error.rate"));
    setError(t(lang, "auth.error.generic"));
  }

  const card = "mx-auto mt-6 max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-sm";
  if (sent) {
    return (
      <div className={card}>
        <h1 className="text-2xl font-bold tracking-tight">{t(lang, "auth.forgotTitle")}</h1>
        <p role="status" className="text-sm text-muted">{t(lang, "auth.forgotSent")}</p>
        <Button variant="secondary" href="/login">{t(lang, "auth.backToSignIn")}</Button>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className={card}>
      <h1 className="text-2xl font-bold tracking-tight">{t(lang, "auth.forgotTitle")}</h1>
      <p className="text-sm text-muted">{t(lang, "auth.forgotBody")}</p>
      <label className="block text-sm font-medium">
        {t(lang, "auth.email")}
        <input name="email" type="email" required maxLength={254} autoComplete="email" className={fieldClass} />
      </label>
      {error ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}
      <Button type="submit" variant="primary" loading={busy} className="w-full">{t(lang, "auth.forgotSubmit")}</Button>
    </form>
  );
}

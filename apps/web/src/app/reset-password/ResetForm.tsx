"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { passwordSchema } from "@backstack/shared";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { fieldClass } from "@/components/AuthForm";
import { Button } from "@/components/ui/Button";

export type ResetOutcome = "mismatch" | "length" | "done" | "expired" | "error";
type Request = (path: string, init: { method: string; body?: unknown }) => Promise<{ status: number }>;

/** Validate locally, then ask the API; `request` is injectable so the checks are testable without a network. */
export async function submitReset(
  input: { token: string; password: string; repeat: string },
  request: Request = apiRequest,
): Promise<ResetOutcome> {
  if (input.password !== input.repeat) return "mismatch";
  if (!passwordSchema.safeParse(input.password).success) return "length";
  try {
    const res = await request("/api/v1/auth/password/reset", {
      method: "POST",
      body: { token: input.token, password: input.password },
    });
    if (res.status === 204) return "done";
    return res.status === 400 ? "expired" : "error";
  } catch {
    return "error";
  }
}

const card = "mx-auto mt-6 max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-sm";

export function ResetForm({ lang, token }: { lang: Lang; token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ResetOutcome | null>(token ? null : "expired");

  if (outcome === "expired") {
    return (
      <div className={card}>
        <h1 className="text-2xl font-bold tracking-tight">{t(lang, "auth.resetExpired")}</h1>
        <Button variant="primary" href="/forgot-password">{t(lang, "auth.resetRequestNew")}</Button>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const result = await submitReset({
      token,
      password: String(form.get("password") ?? ""),
      repeat: String(form.get("repeat") ?? ""),
    });
    setBusy(false);
    if (result === "done") return router.push("/login?reset=1");
    setOutcome(result);
  }

  const message =
    outcome === "mismatch" ? t(lang, "auth.resetMismatch")
    : outcome === "length" ? t(lang, "auth.passwordHint")
    : outcome === "error" ? t(lang, "auth.error.generic")
    : null;

  return (
    <form onSubmit={onSubmit} className={card}>
      <h1 className="text-2xl font-bold tracking-tight">{t(lang, "auth.resetTitle")}</h1>
      <label className="block text-sm font-medium">
        {t(lang, "auth.newPassword")}
        <input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className={fieldClass} />
        <span className="mt-1 block text-xs font-normal text-subtle">{t(lang, "auth.passwordHint")}</span>
      </label>
      <label className="block text-sm font-medium">
        {t(lang, "auth.repeatPassword")}
        <input name="repeat" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className={fieldClass} />
      </label>
      {message ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{message}</p> : null}
      <Button type="submit" variant="primary" loading={busy} className="w-full">{t(lang, "auth.resetSubmit")}</Button>
    </form>
  );
}

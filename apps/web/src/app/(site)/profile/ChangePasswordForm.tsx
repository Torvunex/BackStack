"use client";
import { useRef, useState, type FormEvent } from "react";
import { passwordSchema } from "@backstack/shared";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { fieldClass } from "@/components/AuthForm";
import { Button } from "@/components/ui/Button";

export type ChangeOutcome = "mismatch" | "length" | "done" | "wrong" | "error";
type Request = (path: string, init: { method: string; body?: unknown }) => Promise<{ status: number }>;

/** Validate locally, then ask the API; `request` is injectable so the checks are testable without a network. */
export async function submitChange(
  input: { current: string; password: string; repeat: string },
  request: Request = apiRequest,
): Promise<ChangeOutcome> {
  if (input.password !== input.repeat) return "mismatch";
  if (!passwordSchema.safeParse(input.password).success) return "length";
  try {
    const res = await request("/api/v1/auth/password/change", {
      method: "POST",
      body: { currentPassword: input.current, newPassword: input.password },
    });
    if (res.status === 204) return "done";
    return res.status === 400 ? "wrong" : "error";
  } catch {
    return "error";
  }
}

export function ChangePasswordForm({ lang }: { lang: Lang }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ChangeOutcome | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    const result = await submitChange({
      current: String(form.get("current") ?? ""),
      password: String(form.get("password") ?? ""),
      repeat: String(form.get("repeat") ?? ""),
    });
    setBusy(false);
    if (result === "done") formRef.current?.reset();
    setOutcome(result);
  }

  const message =
    outcome === "mismatch" ? t(lang, "auth.resetMismatch")
    : outcome === "length" ? t(lang, "auth.passwordHint")
    : outcome === "wrong" ? t(lang, "profile.wrongCurrent")
    : outcome === "error" ? t(lang, "auth.error.generic")
    : null;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="max-w-sm space-y-4">
      <label className="block text-sm font-medium">
        {t(lang, "profile.currentPassword")}
        <input name="current" type="password" required maxLength={128} autoComplete="current-password" className={fieldClass} />
      </label>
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
      {outcome === "done" ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{t(lang, "profile.changed")}</p> : null}
      <Button type="submit" variant="primary" loading={busy}>{t(lang, "profile.changeSubmit")}</Button>
    </form>
  );
}

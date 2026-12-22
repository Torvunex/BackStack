"use client";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { fieldClass } from "@/components/AuthForm";
import { Button } from "@/components/ui/Button";

export type DeleteOutcome = "empty" | "done" | "wrong" | "limited" | "error";
type Request = (path: string, init: { method: string; body?: unknown }) => Promise<{ status: number }>;

/** Asks the API to delete the account; `request` is injectable so the outcomes are testable without a network. */
export async function submitDelete(password: string, request: Request = apiRequest): Promise<DeleteOutcome> {
  if (!password) return "empty";
  try {
    const res = await request("/api/v1/auth/delete", { method: "POST", body: { password } });
    if (res.status === 204) return "done";
    if (res.status === 400) return "wrong";
    return res.status === 429 ? "limited" : "error";
  } catch {
    return "error";
  }
}

/** Deletes the account for good, after a second step that asks for the password. */
export function DeleteAccountForm({ lang }: { lang: Lang }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<DeleteOutcome | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const result = await submitDelete(String(new FormData(e.currentTarget).get("password") ?? ""));
    if (result === "done") {
      // A full load, so nothing from the deleted account stays on screen.
      window.location.assign("/");
      return;
    }
    setBusy(false);
    setOutcome(result);
  }

  const message =
    outcome === "empty" ? t(lang, "profile.deleteEmpty")
    : outcome === "wrong" ? t(lang, "profile.deleteWrong")
    : outcome === "limited" ? t(lang, "profile.deleteLimited")
    : outcome === "error" ? t(lang, "auth.error.generic")
    : null;

  if (!confirming) {
    return (
      <Button variant="secondary" onClick={() => setConfirming(true)} className="text-err!">
        {t(lang, "profile.deleteStart")}
      </Button>
    );
  }

  return (
    <form onSubmit={onSubmit} className="max-w-sm space-y-4">
      <p className="text-sm text-fg">{t(lang, "profile.deleteConfirm")}</p>
      <label className="block text-sm font-medium">
        {t(lang, "profile.currentPassword")}
        <input name="password" type="password" required maxLength={128} autoComplete="current-password" autoFocus className={fieldClass} />
      </label>
      {message ? <p role="alert" className="text-sm text-err">{message}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="secondary" loading={busy} className="border-err! text-err!">
          {t(lang, "profile.deleteSubmit")}
        </Button>
        <Button variant="quiet" disabled={busy} onClick={() => (setConfirming(false), setOutcome(null))}>
          {t(lang, "profile.deleteCancel")}
        </Button>
      </div>
    </form>
  );
}

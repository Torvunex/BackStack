"use client";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { fieldClass } from "@/components/AuthForm";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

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

/** Deletes the account for good, after a dialog that asks for the password. */
export function DeleteAccountForm({ lang }: { lang: Lang }) {
  const [open, setOpen] = useState(false);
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

  function onOpenChange(next: boolean) {
    if (busy) return; // Don't close halfway through deleting.
    setOpen(next);
    if (!next) setOutcome(null);
  }

  const message =
    outcome === "empty" ? t(lang, "profile.deleteEmpty")
    : outcome === "wrong" ? t(lang, "profile.deleteWrong")
    : outcome === "limited" ? t(lang, "profile.deleteLimited")
    : outcome === "error" ? t(lang, "auth.error.generic")
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="text-err!">
          {t(lang, "profile.deleteStart")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t(lang, "profile.deleteCancel")}>
        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <DialogTitle>{t(lang, "profile.deleteTitle")}</DialogTitle>
            <DialogDescription>{t(lang, "profile.deleteLead")}</DialogDescription>
          </div>
          <label className="block text-sm font-medium text-fg">
            {t(lang, "profile.deleteConfirm")}
            <input name="password" type="password" required maxLength={128} autoComplete="current-password" autoFocus className={fieldClass} />
          </label>
          {message ? <p role="alert" className="text-sm text-err">{message}</p> : null}
          <div className="-mx-5 -mb-5 flex flex-col-reverse gap-2 rounded-b-xl border-t border-border bg-surface px-5 py-4 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="quiet" disabled={busy}>
                {t(lang, "profile.deleteCancel")}
              </Button>
            </DialogClose>
            <Button type="submit" variant="secondary" loading={busy} className="border-err! text-err!">
              {t(lang, "profile.deleteSubmit")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

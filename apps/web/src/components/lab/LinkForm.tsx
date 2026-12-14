"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";

const fieldClass =
  "ring-focus mt-1.5 w-full rounded-lg border border-border-strong bg-transparent px-3 py-2 font-mono text-base uppercase tracking-widest text-fg transition-colors placeholder:text-subtle hover:border-subtle";

/** Lowercase, spaces and the dash all work: "abcd 2345" becomes "ABCD-2345". Anything else is left for the API to refuse. */
export function normalizeUserCode(typed: string): string {
  const code = typed.replace(/[\s-]/g, "").toUpperCase();
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Confirms the code a terminal is showing, so that computer can save passes to this account. */
export function LinkForm({ lang }: { lang: Lang }) {
  const [error, setError] = useState<string | null>(null);
  const [linked, setLinked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const userCode = normalizeUserCode(String(new FormData(e.currentTarget).get("code") ?? ""));
    if (!userCode) return setError(t(lang, "lab.linkEmpty"));
    setBusy(true);
    setError(null);
    const res = await apiRequest<{ deviceName?: string; error?: string }>("/api/v1/lab/link/confirm", {
      method: "POST",
      body: { userCode },
    }).catch(() => null);
    setBusy(false);
    if (res?.ok && res.data?.deviceName) return setLinked(res.data.deviceName);
    setError(res?.data?.error ?? t(lang, "lab.linkFailed"));
  }

  if (linked !== null) {
    return (
      <p role="status" className="mt-6 rounded-lg border border-accent px-4 py-3 text-sm text-accent-text">
        {t(lang, "lab.linkDone", { name: linked })}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 max-w-sm space-y-4">
      <label className="block text-sm font-medium">
        {t(lang, "lab.linkCode")}
        <input
          name="code"
          required
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="ABCD-2345"
          className={fieldClass}
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" loading={busy}>
        {t(lang, "lab.linkConfirm")}
      </Button>
    </form>
  );
}

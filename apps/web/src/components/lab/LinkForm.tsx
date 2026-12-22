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

type LinkAnswer = { deviceName?: string; error?: string };

/**
 * The second step: names the computer waiting with the code, so a learner talked into entering
 * someone else's code sees a name they don't recognise before anything is linked.
 */
export function LinkReview({
  lang,
  deviceName,
  busy,
  onConfirm,
  onCancel,
}: {
  lang: Lang;
  deviceName: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-6 max-w-sm space-y-4">
      <p className="text-sm">
        {t(lang, "lab.linkReview")} <span className="font-mono font-medium text-fg">{deviceName}</span>
      </p>
      <p className="text-sm text-muted">{t(lang, "lab.linkWarning")}</p>
      <div className="flex gap-3">
        <Button variant="primary" loading={busy} onClick={onConfirm}>
          {t(lang, "lab.linkConfirm")}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          {t(lang, "lab.linkCancel")}
        </Button>
      </div>
    </div>
  );
}

/** Looks up the code a terminal is showing, then links that computer once the learner confirms it is theirs. */
export function LinkForm({ lang }: { lang: Lang }) {
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<{ userCode: string; deviceName: string } | null>(null);
  const [linked, setLinked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(path: "lookup" | "confirm", userCode: string) {
    setBusy(true);
    setError(null);
    const res = await apiRequest<LinkAnswer>(`/api/v1/lab/link/${path}`, { method: "POST", body: { userCode } }).catch(() => null);
    setBusy(false);
    if (res?.ok && res.data?.deviceName) return res.data.deviceName;
    setError(res?.data?.error ?? t(lang, "lab.linkFailed"));
    return null;
  }

  async function onLookup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const userCode = normalizeUserCode(String(new FormData(e.currentTarget).get("code") ?? ""));
    if (!userCode) return setError(t(lang, "lab.linkEmpty"));
    const deviceName = await send("lookup", userCode);
    if (deviceName !== null) setWaiting({ userCode, deviceName });
  }

  async function onConfirm() {
    if (!waiting) return;
    const deviceName = await send("confirm", waiting.userCode);
    if (deviceName !== null) setLinked(deviceName);
    else setWaiting(null);
  }

  if (linked !== null) {
    return (
      <p role="status" className="mt-6 rounded-lg border border-accent px-4 py-3 text-sm text-accent-text">
        {t(lang, "lab.linkDone", { name: linked })}
      </p>
    );
  }

  if (waiting !== null) {
    return (
      <LinkReview
        lang={lang}
        deviceName={waiting.deviceName}
        busy={busy}
        onConfirm={onConfirm}
        onCancel={() => setWaiting(null)}
      />
    );
  }

  return (
    <form onSubmit={onLookup} className="mt-6 max-w-sm space-y-4">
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
        <p role="alert" className="text-sm text-err">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="primary" loading={busy}>
        {t(lang, "lab.linkNext")}
      </Button>
    </form>
  );
}

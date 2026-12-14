"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { formatDate } from "./steps";

/** The API's own words when it gave some, otherwise the generic text. */
export function removeErrorText(data: { error?: unknown } | null | undefined, fallback: string): string {
  return typeof data?.error === "string" && data.error ? data.error : fallback;
}

export interface LabDevice {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** The computers linked to this account, each with a Remove button. */
export function Devices({ lang, devices }: { lang: Lang; devices: LabDevice[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(devices);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(id: string) {
    setBusy(id);
    setError(null);
    const res = await apiRequest<{ error?: string }>(`/api/v1/lab/devices/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    setBusy(null);
    // 404 means it is already gone, which is what the learner wanted.
    if (!res || (!res.ok && res.status !== 404)) return setError(removeErrorText(res?.data, t(lang, "lab.removeFailed")));
    setRows((r) => r.filter((d) => d.id !== id));
    router.refresh();
  }

  return (
    <div>
      <ul className="mt-3 flex flex-col gap-2.5">
        {rows.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{d.name}</p>
              <p className="mt-0.5 text-xs text-muted">
                {t(lang, "lab.deviceAdded", { date: formatDate(d.createdAt) })} ·{" "}
                {d.lastUsedAt ? t(lang, "lab.deviceUsed", { date: formatDate(d.lastUsedAt) }) : t(lang, "lab.deviceNeverUsed")}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={busy === d.id}
              aria-label={t(lang, "lab.removeLabel", { name: d.name })}
              onClick={() => remove(d.id)}
            >
              {t(lang, "lab.remove")}
            </Button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}

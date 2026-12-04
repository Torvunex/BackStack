"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";

export function CompleteButton({ lang, slug }: { lang: Lang; slug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [awarded, setAwarded] = useState<number | null>(null);

  async function onClick() {
    setBusy(true);
    setError(false);
    const res = await apiRequest<{ xpAwarded: number }>(`/api/v1/progress/lessons/${encodeURIComponent(slug)}/complete`, {
      method: "POST",
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok || !res.data) return setError(true);
    setAwarded(res.data.xpAwarded);
    router.refresh();
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className="rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
      >
        {busy ? t(lang, "lesson.completing") : t(lang, "lesson.complete")}
      </button>
      {awarded ? <span role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{t(lang, "lesson.xpAwarded", { n: awarded })}</span> : null}
      {error ? <span role="alert" className="text-sm text-red-600">{t(lang, "auth.error.generic")}</span> : null}
    </div>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { Button } from "./ui/Button";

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
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" onClick={onClick} loading={busy}>
        {t(lang, "lesson.complete")}
      </Button>
      {awarded ? <span role="status" className="text-sm text-accent-text">{t(lang, "lesson.xpAwarded", { n: awarded })}</span> : null}
      {error ? <span role="alert" className="text-sm text-red-600 dark:text-red-400">{t(lang, "auth.error.generic")}</span> : null}
    </div>
  );
}

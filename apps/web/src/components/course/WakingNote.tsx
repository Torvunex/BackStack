"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";

const REFRESH_EVERY_MS = 5_000;
const MAX_REFRESHES = 6;

/** Shown while the API wakes from sleep: says so, and re-renders the page until progress loads. */
export function WakingNote({ lang }: { lang: Lang }) {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= MAX_REFRESHES) clearInterval(id);
    }, REFRESH_EVERY_MS);
    return () => clearInterval(id);
  }, [router]);
  return (
    <p role="status" className="mt-5 text-sm text-muted">
      {t(lang, "learn.waking")}
    </p>
  );
}

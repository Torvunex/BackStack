"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { t, type Lang } from "@/lib/i18n";

const REFRESH_EVERY_MS = 5_000;
const MAX_REFRESHES = 6;

/** Shown while the API host wakes from sleep; re-renders the page until it answers. */
export function WakingUp({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= MAX_REFRESHES) {
        clearInterval(id);
        setGaveUp(true);
      }
    }, REFRESH_EVERY_MS);
    return () => clearInterval(id);
  }, [router]);

  return (
    <div role="status" className="mx-auto max-w-md py-16 text-center">
      <div
        aria-hidden="true"
        className="mx-auto mb-4 size-8 rounded-full border-2 border-border border-t-accent motion-safe:animate-spin"
      />
      <p className="font-medium">{t(lang, "waking.title")}</p>
      {gaveUp ? <p className="mt-2 text-sm text-muted">{t(lang, "waking.stillTrying")}</p> : null}
      <Button variant="secondary" size="sm" className="mt-4" onClick={() => router.refresh()}>
        {t(lang, "waking.retry")}
      </Button>
    </div>
  );
}

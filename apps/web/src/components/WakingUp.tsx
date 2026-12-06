"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const REFRESH_EVERY_MS = 5_000;
const MAX_REFRESHES = 6;

/** Shown while the API host wakes from sleep; re-renders the page until it answers. */
export function WakingUp() {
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
    <div role="status" className="mx-auto max-w-md py-16 text-center">
      <div
        aria-hidden="true"
        className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-neutral-300 border-t-emerald-500"
      />
      <p className="font-medium">Waking up the server…</p>
      <button type="button" onClick={() => router.refresh()} className="mt-4 rounded border border-neutral-300 px-3 py-1 text-sm dark:border-neutral-700">
        Retry
      </button>
    </div>
  );
}

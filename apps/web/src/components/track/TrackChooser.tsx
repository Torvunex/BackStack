"use client";
import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { TRACKS, type Track } from "@backstack/shared";
import { apiRequest } from "@/lib/api";
import { t, type Lang } from "@/lib/i18n";
import { Button } from "../ui/Button";

type Request = (path: string, init: { method: string; body?: unknown }) => Promise<{ ok: boolean }>;

/** Save the learner's track; true only when the API accepted it. `request` is injectable for tests. */
export async function chooseTrack(track: Track, request: Request = apiRequest): Promise<boolean> {
  try {
    const res = await request("/api/v1/tracks/me", { method: "PUT", body: { track } });
    return res.ok;
  } catch {
    return false;
  }
}

const SIGN_UP = "/register?next=/learn";

interface Props {
  lang: Lang;
  current: Track | null;
  variant: "cards" | "prompt";
  signedIn: boolean;
  /** For the cards' "{n} lessons · about {h} hours" line; the prompt ignores them. */
  lessonCount: number;
  hours: number;
}

export function TrackChooser({ lang, current, variant, signedIn, lessonCount, hours }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<Track | null>(null);
  const [error, setError] = useState(false);

  async function pick(track: Track) {
    setBusy(track);
    setError(false);
    const ok = await chooseTrack(track);
    setBusy(null);
    if (!ok) return setError(true);
    router.refresh();
  }

  const name = (track: Track) => t(lang, `track.${track}`);
  const label = (track: Track) =>
    track === current ? t(lang, "track.current")
    : current ? t(lang, "track.switch", { track: name(track) })
    : t(lang, "track.pick", { track: name(track) });

  const action = (track: Track, variantName: "primary" | "secondary") =>
    signedIn ? (
      <Button
        variant={variantName}
        onClick={() => pick(track)}
        loading={busy === track}
        disabled={track === current || (busy !== null && busy !== track)}
      >
        {label(track)}
      </Button>
    ) : (
      <Button variant={variantName} href={SIGN_UP}>
        {t(lang, "track.signUp")}
      </Button>
    );

  const alert = error ? (
    <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
      {t(lang, "auth.error.generic")}
    </p>
  ) : null;

  if (variant === "prompt") {
    return (
      <section className="mt-6 rounded-xl border border-border p-6">
        <h2 className="text-lg font-semibold">{t(lang, "track.promptTitle")}</h2>
        <p className="mt-1.5 text-sm text-muted">{t(lang, "track.promptLead")}</p>
        <div className="mt-4 flex flex-wrap gap-3">{TRACKS.map((track) => <Fragment key={track}>{action(track, "primary")}</Fragment>)}</div>
        {alert}
      </section>
    );
  }

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        {TRACKS.map((track) => (
          <div
            key={track}
            className={`flex flex-col rounded-xl border p-5 ${track === current ? "border-border-strong bg-surface" : "border-border"}`}
          >
            <h3 className="text-lg font-semibold">{name(track)}</h3>
            <p className="mt-1 text-sm text-muted">{t(lang, `track.${track}Line`)}</p>
            <p className="mt-2 text-xs font-medium text-subtle">{t(lang, "track.meta", { n: lessonCount, h: hours })}</p>
            <div className="mt-4">{action(track, track === current ? "secondary" : "primary")}</div>
          </div>
        ))}
      </div>
      {alert}
    </div>
  );
}

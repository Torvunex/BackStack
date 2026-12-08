import type { Session } from "@/lib/access";
import type { Progress } from "@/lib/session";

export interface MapNotices {
  /** Sign-up banner for signed-out visitors. */
  banner: boolean;
  /** "Couldn't load your progress" note: session unknown or progress fetch failed while signed in. */
  progressNote: boolean;
  /** Progress summary and skip link. */
  signedInBar: boolean;
  /** Skip-mode view: only for signed-in users whose progress loaded. */
  skipping: boolean;
}

export function mapNotices(session: Session, progress: Progress | null, mode: string | string[] | undefined): MapNotices {
  const signedIn = session.status === "signedIn";
  return {
    banner: session.status === "signedOut",
    progressNote: session.status !== "signedOut" && progress === null,
    signedInBar: signedIn && progress !== null,
    skipping: mode === "skip" && signedIn && progress !== null,
  };
}

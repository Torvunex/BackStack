import { communityUrl } from "@/lib/community";
import { listLessons } from "@/lib/content";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession } from "@/lib/session";
import { LandingView } from "@/components/landing/LandingView";

export default async function Home() {
  const [{ lang }, session, lessons] = await Promise.all([getPrefs(), getSession(), listLessons()]);
  // Progress only exists for a signed-in visitor; skip the request otherwise.
  const progress = session.status === "signedIn" ? await getProgress() : null;
  return <LandingView lang={lang} session={session} progress={progress} lessons={lessons} community={communityUrl()} />;
}

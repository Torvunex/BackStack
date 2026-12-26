import { ViewTransition } from "react";
import { communityUrl } from "@/lib/community";
import { listLessonsOrEmpty } from "@/lib/content";
import { listGuidesOrEmpty } from "@/lib/guides";
import { getLabPasses } from "@/lib/lab";
import { getPrefs } from "@/lib/prefsServer";
import { toGuideSearchItems, toSearchItems, toTrackSearchItems } from "@/lib/search";
import { getProgress, getSession, getTrack } from "@/lib/session";
import { listTrackLessonsOrEmpty } from "@/lib/tracks";
import { AppShell } from "@/components/shell/AppShell";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { PAGE_NAV } from "@/components/ui/Button";

/** Every page except the home page: the top bar, the sidebar and the page area. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  // The lessons and guides feed the search palette for everyone.
  const [{ lang, theme, sidebarCollapsed }, session, lessons, allTrackLessons, guides] = await Promise.all([
    getPrefs(),
    getSession(),
    listLessonsOrEmpty(),
    listTrackLessonsOrEmpty(),
    listGuidesOrEmpty(),
  ]);
  // Course progress only shows when signed in; skip the extra work otherwise.
  const signedIn = session.status === "signedIn";
  const [progress, trackChoice, labPassResult] = signedIn ? await Promise.all([getProgress(), getTrack(), getLabPasses()]) : [null, null, null];
  // null = nothing to show (signed out) or the API could not say; the panel tells those apart.
  const labPasses = labPassResult?.status === "ok" ? labPassResult.items : null;
  const trackLessons = signedIn ? allTrackLessons : [];
  const track = trackChoice === "unavailable" ? null : trackChoice;
  return (
    <AppShell
      lang={lang}
      theme={theme}
      collapsed={sidebarCollapsed}
      searchItems={[...toSearchItems(lessons), ...toTrackSearchItems(allTrackLessons), ...toGuideSearchItems(guides)]}
      signedOut={session.status === "signedOut"}
      labPasses={labPasses}
      sidebar={<Sidebar lang={lang} session={session} progress={progress} lessons={lessons} track={track} trackLessons={trackLessons} community={communityUrl()} />}
    >
      {/* Crossfade (the "page" class in globals.css) only for navigations tagged
          PAGE_NAV via <Link transitionTypes>; untyped transitions such as
          router.refresh() do not animate. */}
      <ViewTransition default={{ [PAGE_NAV]: "page", default: "none" }}>
        <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">{children}</main>
      </ViewTransition>
    </AppShell>
  );
}

import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ViewTransition } from "react";
import { communityUrl } from "@/lib/community";
import { listLessonsOrEmpty } from "@/lib/content";
import { getPrefs } from "@/lib/prefsServer";
import { toSearchItems, toTrackSearchItems } from "@/lib/search";
import { getProgress, getSession, getTrack } from "@/lib/session";
import { listTrackLessons } from "@/lib/tracks";
import { AppShell } from "@/components/shell/AppShell";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { PAGE_NAV } from "@/components/ui/Button";
import "./globals.css";

// Self-hosted by next/font; exposed as --font-geist and used by --font-sans in globals.css.
const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The lessons feed the search palette for everyone.
  const [{ lang, theme, sidebarCollapsed }, session, lessons, allTrackLessons] = await Promise.all([
    getPrefs(),
    getSession(),
    listLessonsOrEmpty(),
    listTrackLessons().catch(() => []),
  ]);
  // Course progress only shows when signed in; skip the extra work otherwise.
  const signedIn = session.status === "signedIn";
  const [progress, trackChoice] = signedIn ? await Promise.all([getProgress(), getTrack()]) : [null, null];
  const trackLessons = signedIn ? allTrackLessons : [];
  const track = trackChoice === "unavailable" ? null : trackChoice;
  return (
    <html lang={lang} data-theme={theme} className={geist.variable}>
      <body>
        <AppShell
          lang={lang}
          theme={theme}
          collapsed={sidebarCollapsed}
          searchItems={[...toSearchItems(lessons), ...toTrackSearchItems(allTrackLessons)]}
          signedOut={session.status === "signedOut"}
          sidebar={<Sidebar lang={lang} session={session} progress={progress} lessons={lessons} track={track} trackLessons={trackLessons} community={communityUrl()} />}
        >
          {/* Crossfade (the "page" class in globals.css) only for navigations tagged
              PAGE_NAV via <Link transitionTypes>; untyped transitions such as
              router.refresh() do not animate. */}
          <ViewTransition default={{ [PAGE_NAV]: "page", default: "none" }}>
            <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">{children}</main>
          </ViewTransition>
        </AppShell>
      </body>
    </html>
  );
}

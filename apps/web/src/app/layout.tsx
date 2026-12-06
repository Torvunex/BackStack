import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ViewTransition } from "react";
import { listLessonsOrEmpty } from "@/lib/content";
import { getPrefs } from "@/lib/prefsServer";
import { getProgress, getSession } from "@/lib/session";
import { MobileNav } from "@/components/sidebar/MobileNav";
import { Sidebar } from "@/components/sidebar/Sidebar";
import { PAGE_NAV } from "@/components/ui/Button";
import "./globals.css";

// Self-hosted by next/font; exposed as --font-geist and used by --font-sans in globals.css.
const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ lang, theme, sidebarCollapsed }, session] = await Promise.all([getPrefs(), getSession()]);
  // Course progress only shows when signed in; skip the extra work otherwise.
  const [progress, lessons] =
    session.status === "signedIn" ? await Promise.all([getProgress(), listLessonsOrEmpty()]) : [null, []];
  return (
    <html lang={lang} data-theme={theme} className={geist.variable}>
      <body>
        <div className="md:flex">
          <MobileNav lang={lang}>
            <Sidebar lang={lang} theme={theme} session={session} progress={progress} lessons={lessons} collapsed={sidebarCollapsed} />
          </MobileNav>
          <div className="min-w-0 flex-1">
            {/* Crossfade (the "page" class in globals.css) only for navigations tagged
                PAGE_NAV via <Link transitionTypes>; untyped transitions such as
                router.refresh() do not animate. */}
            <ViewTransition default={{ [PAGE_NAV]: "page", default: "none" }}>
              <main className="mx-auto max-w-5xl px-4 py-10 md:px-8">{children}</main>
            </ViewTransition>
          </div>
        </div>
      </body>
    </html>
  );
}

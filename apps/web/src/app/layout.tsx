import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ViewTransition } from "react";
import { getPrefs } from "@/lib/prefsServer";
import { getSession } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
import { PAGE_NAV } from "@/components/ui/Button";
import "./globals.css";

// Self-hosted by next/font; exposed as --font-geist and used by --font-sans in globals.css.
const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ lang, theme }, session] = await Promise.all([getPrefs(), getSession()]);
  const user = session.status === "signedIn" ? session.user : null;
  return (
    <html lang={lang} data-theme={theme} className={geist.variable}>
      <body>
        <Navbar lang={lang} theme={theme} user={user} />
        {/* Crossfade (the "page" class in globals.css) only for navigations tagged
            PAGE_NAV via <Link transitionTypes>; untyped transitions such as
            router.refresh() do not animate. */}
        <ViewTransition default={{ [PAGE_NAV]: "page", default: "none" }}>
          <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
        </ViewTransition>
      </body>
    </html>
  );
}

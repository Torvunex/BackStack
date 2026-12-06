import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ViewTransition } from "react";
import { getPrefs } from "@/lib/prefsServer";
import { getSession } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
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
        {/* Navigations update the page inside; the "page" class gives them a short crossfade (globals.css). */}
        <ViewTransition default="page">
          <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
        </ViewTransition>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getPrefs } from "@/lib/prefsServer";
import "./globals.css";

// Self-hosted by next/font; exposed as --font-geist / --font-geist-mono and used in globals.css.
const geist = Geist({ subsets: ["latin"], display: "swap", variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-geist-mono" });

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

/** The page frame for every route: language, theme and fonts. The home page and the
 *  rest of the site ("(site)/layout.tsx") each add their own navigation inside it. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await getPrefs();
  return (
    <html lang={lang} data-theme={theme} className={`${geist.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

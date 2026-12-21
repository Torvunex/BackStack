import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { getPrefs } from "@/lib/prefsServer";
import "./globals.css";

// Self-hosted by next/font; exposed as --font-plex / --font-plex-mono and used in globals.css.
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--font-plex" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], display: "swap", variable: "--font-plex-mono" });

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

/** The page frame for every route: language, theme and fonts. The home page and the
 *  rest of the site ("(site)/layout.tsx") each add their own navigation inside it. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, theme } = await getPrefs();
  return (
    <html lang={lang} data-theme={theme} className={`${plex.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

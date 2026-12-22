import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { getPrefs } from "@/lib/prefsServer";
import { OG_BASE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, siteUrl } from "@/lib/site";
import "./globals.css";

// Self-hosted by next/font; exposed as --font-plex / --font-plex-mono and used in globals.css.
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--font-plex" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], display: "swap", variable: "--font-plex-mono" });

// Pages set only their own name; the template adds the site's. Icons and the share image come
// from icon.svg, apple-icon.tsx and opengraph-image.tsx in this folder.
export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: SITE_TITLE, template: "%s · BackStack" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: OG_BASE,
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#16181b" },
  ],
};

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

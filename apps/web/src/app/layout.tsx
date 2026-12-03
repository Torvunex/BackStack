import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LANG_COOKIE, THEME_COOKIE, parseLang, parseTheme } from "@/lib/i18n";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const lang = parseLang(store.get(LANG_COOKIE)?.value);
  const theme = parseTheme(store.get(THEME_COOKIE)?.value);
  return (
    <html lang={lang} data-theme={theme}>
      <body>
        <Navbar lang={lang} theme={theme} />
        <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
      </body>
    </html>
  );
}

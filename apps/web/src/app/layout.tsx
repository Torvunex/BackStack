import type { Metadata } from "next";
import { getPrefs } from "@/lib/prefsServer";
import { getUser } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ lang, theme }, user] = await Promise.all([getPrefs(), getUser()]);
  return (
    <html lang={lang} data-theme={theme}>
      <body>
        <Navbar lang={lang} theme={theme} user={user} />
        <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
      </body>
    </html>
  );
}

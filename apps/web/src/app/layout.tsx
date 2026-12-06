import type { Metadata } from "next";
import { getPrefs } from "@/lib/prefsServer";
import { getSession } from "@/lib/session";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = { title: "BackStack", description: "Learn backend development step by step." };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ lang, theme }, session] = await Promise.all([getPrefs(), getSession()]);
  const user = session.status === "signedIn" ? session.user : null;
  return (
    <html lang={lang} data-theme={theme}>
      <body>
        <Navbar lang={lang} theme={theme} user={user} />
        <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
      </body>
    </html>
  );
}

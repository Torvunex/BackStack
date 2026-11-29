import type { Metadata } from "next";
import { Geist, Geist_Mono, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import { AppPreferencesProvider } from "@/components/providers/AppPreferencesProvider";
import { Navbar } from "@/components/layout/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const banglaFont = Hind_Siliguri({
  variable: "--font-bangla",
  weight: ["400", "500", "600", "700"],
  subsets: ["bengali", "latin"],
});

export const metadata: Metadata = {
  title: "BackStack — Backend Engineering Community & Lab",
  description: "Learn backend engineering with live simulations, Bangla/English lessons, and terminal challenges.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="beige"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${banglaFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AppPreferencesProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
        </AppPreferencesProvider>
      </body>
    </html>
  );
}
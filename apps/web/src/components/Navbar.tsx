import Link from "next/link";
import { t, type Lang, type Theme } from "@/lib/i18n";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar({ lang, theme }: { lang: Lang; theme: Theme }) {
  return (
    <header className="border-b border-neutral-200 dark:border-neutral-800">
      <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold">{t(lang, "brand")}</Link>
        <div className="flex items-center gap-4">
          <Link href="/learn" className="text-sm hover:underline">{t(lang, "nav.learn")}</Link>
          <LanguageToggle lang={lang} />
          <ThemeToggle lang={lang} theme={theme} />
        </div>
      </nav>
    </header>
  );
}

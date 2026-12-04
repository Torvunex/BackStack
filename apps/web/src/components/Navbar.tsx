import Link from "next/link";
import { t, type Lang, type Theme } from "@/lib/i18n";
import type { ApiUser } from "@/lib/api";
import { LanguageToggle } from "./LanguageToggle";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar({ lang, theme, user }: { lang: Lang; theme: Theme; user: ApiUser | null }) {
  return (
    <header className="border-b border-neutral-200 dark:border-neutral-800">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-semibold">{t(lang, "brand")}</Link>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/learn" className="text-sm hover:underline">{t(lang, "nav.learn")}</Link>
          {user ? (
            <>
              <span className="text-sm text-neutral-600 dark:text-neutral-400">{user.displayName} · {user.xp} {t(lang, "learn.xp")}</span>
              <SignOutButton lang={lang} />
            </>
          ) : (
            <Link href="/login" className="text-sm hover:underline">{t(lang, "nav.signIn")}</Link>
          )}
          <LanguageToggle lang={lang} />
          <ThemeToggle lang={lang} theme={theme} />
        </div>
      </nav>
    </header>
  );
}

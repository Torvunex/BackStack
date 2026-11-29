"use client";

import Link from "next/link";
import { usePreferences } from "@/components/providers/AppPreferencesProvider";

export function Navbar() {
    const { theme, lang, t, toggleTheme, toggleLang } = usePreferences();

    return (
        <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
            <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
                {/* Left: Brand + Navigation */}
                <div className="flex items-center gap-8">
                    <Link href="/" className="font-mono text-lg font-bold tracking-tight">
                        BackStack<span className="text-action-green">_</span>
                    </Link>

                    <div className="hidden items-center gap-6 text-sm font-medium text-muted md:flex">
                        <Link href="/courses" className="hover:text-ink transition-colors">
                            {t.nav.courses}
                        </Link>
                        <Link href="/challenges" className="hover:text-ink transition-colors">
                            {t.nav.challenges}
                        </Link>
                        <Link href="/community" className="hover:text-ink transition-colors">
                            {t.nav.community}
                        </Link>
                    </div>
                </div>

                {/* Right: Language Switcher + Beige/Dark Toggle + Sign In */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={toggleLang}
                        className="cursor-pointer rounded border border-border bg-bg px-3 py-1.5 font-mono text-xs font-semibold hover:border-ink transition-colors"
                        title="Switch Language"
                    >
                        <span className={lang === "en" ? "text-ink underline" : "text-muted"}>EN</span>
                        <span className="mx-1.5 text-muted">|</span>
                        <span className={lang === "bn" ? "text-ink underline" : "text-muted"}>বাংলা</span>
                    </button>

                    <button
                        onClick={toggleTheme}
                        className="cursor-pointer rounded border border-border bg-bg px-3 py-1.5 font-mono text-xs font-semibold hover:border-ink transition-colors"
                        title="Switch Theme"
                    >
                        {theme === "beige" ? "Dark" : "Beige"}
                    </button>

                    <Link
                        href="/login"
                        className="rounded bg-action-blue px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                    >
                        {t.nav.signIn}
                    </Link>
                </div>
            </nav>
        </header>
    );
}
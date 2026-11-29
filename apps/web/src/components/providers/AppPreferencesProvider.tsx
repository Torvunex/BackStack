"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import en from "@/messages/en.json";
import bn from "@/messages/bn.json";

export type Theme = "beige" | "dark";
export type Lang = "en" | "bn";

const dictionaries = { en, bn };
const STORAGE_EVENT = "backstack-prefs-change";

function subscribe(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener(STORAGE_EVENT, callback);
    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(STORAGE_EVENT, callback);
    };
}

function readPref<T extends string>(key: string, fallback: T): T {
    const val = window.localStorage.getItem(key);
    return (val as T) || fallback;
}

interface PrefsContextValue {
    theme: Theme;
    lang: Lang;
    t: typeof en;
    toggleTheme: () => void;
    toggleLang: () => void;
}

const PrefsContext = createContext<PrefsContextValue | null>(null);

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
    // useSyncExternalStore prevents SSR hydration mismatch cleanly in React 19
    const theme = useSyncExternalStore<Theme>(
        subscribe,
        () => readPref<Theme>("backstack-theme", "beige"),
        () => "beige"
    );

    const lang = useSyncExternalStore<Lang>(
        subscribe,
        () => readPref<Lang>("backstack-lang", "en"),
        () => "en"
    );

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        document.documentElement.lang = lang;
    }, [theme, lang]);

    const toggleTheme = () => {
        const next: Theme = theme === "beige" ? "dark" : "beige";
        window.localStorage.setItem("backstack-theme", next);
        window.dispatchEvent(new Event(STORAGE_EVENT));
    };

    const toggleLang = () => {
        const next: Lang = lang === "en" ? "bn" : "en";
        window.localStorage.setItem("backstack-lang", next);
        window.dispatchEvent(new Event(STORAGE_EVENT));
    };

    return (
        <PrefsContext.Provider value={{ theme, lang, t: dictionaries[lang], toggleTheme, toggleLang }}>
            {children}
        </PrefsContext.Provider>
    );
}

export function usePreferences() {
    const ctx = useContext(PrefsContext);
    if (!ctx) throw new Error("usePreferences must be used inside AppPreferencesProvider");
    return ctx;
}
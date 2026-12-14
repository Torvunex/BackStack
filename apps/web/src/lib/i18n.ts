import en from "../messages/en.json";

export const LANGS = ["en"] as const;
export const THEMES = ["system", "light", "dark"] as const;
export type Lang = (typeof LANGS)[number];
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "bs_theme";
/** "collapsed" | "open"; read by the layout so the sidebar renders at the right width. */
export const SIDEBAR_COOKIE = "bs_sidebar";

const catalogs: Record<Lang, Record<string, string>> = { en };

/** Translate `key`; an unknown key returns the key itself. */
export function t(lang: Lang, key: string, params?: Record<string, string | number>): string {
  const text = catalogs[lang][key] ?? key;
  return params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;
}

export const parseTheme = (v: string | undefined): Theme => (THEMES as readonly string[]).includes(v ?? "") ? (v as Theme) : "dark"; // No saved choice: dark is the default.

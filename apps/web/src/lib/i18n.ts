import en from "../messages/en.json";
import bn from "../messages/bn.json";

export const LANGS = ["en", "bn"] as const;
export const THEMES = ["system", "light", "dark"] as const;
export type Lang = (typeof LANGS)[number];
export type Theme = (typeof THEMES)[number];

export const LANG_COOKIE = "bs_lang";
export const THEME_COOKIE = "bs_theme";

const catalogs: Record<Lang, Record<string, string>> = { en, bn };

/** Translate `key`; a key missing in `bn` falls back to `en`, then to the key itself. */
export function t(lang: Lang, key: string): string {
  return catalogs[lang][key] ?? catalogs.en[key] ?? key;
}

export const parseLang = (v: string | undefined): Lang => (LANGS as readonly string[]).includes(v ?? "") ? (v as Lang) : "en";
export const parseTheme = (v: string | undefined): Theme => (THEMES as readonly string[]).includes(v ?? "") ? (v as Theme) : "system";

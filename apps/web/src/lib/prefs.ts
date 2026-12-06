"use client";
import { LANG_COOKIE, SIDEBAR_COOKIE, THEME_COOKIE, type Lang, type Theme } from "./i18n";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const ONE_YEAR = 60 * 60 * 24 * 365;

const setCookie = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
};

/** Write the preference cookies only (no API call). */
export function applyPrefCookies(prefs: { language?: Lang; theme?: Theme }) {
  if (prefs.language) setCookie(LANG_COOKIE, prefs.language);
  if (prefs.theme) setCookie(THEME_COOKIE, prefs.theme);
}

/** Remember the sidebar width for the next server render (cookie only). */
export function saveSidebarCollapsed(collapsed: boolean) {
  setCookie(SIDEBAR_COOKIE, collapsed ? "collapsed" : "open");
}

/** Save to the cookie (works signed out) and, best-effort, to the signed-in user. */
export async function savePrefs(prefs: { language?: Lang; theme?: Theme }) {
  applyPrefCookies(prefs);
  try {
    await fetch(`${API}/api/v1/auth/preferences`, {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(prefs),
    });
  } catch {
    // Signed out or API unreachable: the cookie already holds the choice.
  }
}

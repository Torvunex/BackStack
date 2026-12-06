import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, SIDEBAR_COOKIE, THEME_COOKIE, parseLang, parseTheme } from "./i18n";

export async function getPrefs() {
  const store = await cookies();
  return {
    lang: parseLang(store.get(LANG_COOKIE)?.value),
    theme: parseTheme(store.get(THEME_COOKIE)?.value),
    sidebarCollapsed: store.get(SIDEBAR_COOKIE)?.value === "collapsed",
  };
}

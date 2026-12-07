import "server-only";
import { cookies } from "next/headers";
import { SIDEBAR_COOKIE, THEME_COOKIE, parseTheme, type Lang } from "./i18n";

export async function getPrefs() {
  const store = await cookies();
  return {
    lang: "en" as Lang,
    theme: parseTheme(store.get(THEME_COOKIE)?.value),
    sidebarCollapsed: store.get(SIDEBAR_COOKIE)?.value === "collapsed",
  };
}

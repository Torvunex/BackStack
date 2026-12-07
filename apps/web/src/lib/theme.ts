import type { Theme } from "./i18n";

/** The theme one click moves to. From "system" it goes to the opposite of what the device currently shows. */
export function nextTheme(current: Theme, systemDark: boolean): "light" | "dark" {
  const showing = current === "system" ? (systemDark ? "dark" : "light") : current;
  return showing === "dark" ? "light" : "dark";
}

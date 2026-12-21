"use client";

import { useEffect } from "react";

/** Opens the folded section a #link points at, on load, on hash change and on repeat clicks. */
export function HashOpener() {
  useEffect(() => {
    const open = (hash: string) => {
      const el = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (el instanceof HTMLDetailsElement) el.open = true;
    };
    const onHash = () => open(window.location.hash);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
      if (a) open(a.getAttribute("href") ?? "");
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}

"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { SignOutButton } from "@/components/SignOutButton";
import { PAGE_NAV } from "@/components/ui/Button";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { savePrefs } from "@/lib/prefs";
import { Icon } from "./parts";

const LANG_SHORT: Record<Lang, string> = { en: "EN", bn: "বাং" };
const LANG_NAME: Record<Lang, string> = { en: "English", bn: "বাংলা" };

const menuItem =
  "ring-focus flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-muted " +
  "transition-colors duration-(--dur-fast) hover:bg-surface-2 hover:text-fg focus-visible:bg-surface-2 focus-visible:text-fg";

const initial = (name: string, email: string) => (Array.from(name.trim())[0] ?? email[0] ?? "?").toUpperCase();

/**
 * Avatar button that opens the account menu: Profile, Redo the interview,
 * Language and Sign out. Arrow keys / Home / End move between items; Escape,
 * Tab and a click outside close it and hand focus back to the button.
 */
export function AccountMenu({ lang, user }: { lang: Lang; user: { displayName: string; email: string } }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusOnOpen = useRef<"first" | "last">("first");
  const menuId = useId();

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const list = items();
    (focusOnOpen.current === "last" ? list.at(-1) : list[0])?.focus();

    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
      // Hand focus back unless the click itself put it somewhere useful.
      const active = document.activeElement;
      if (!active || active === document.body || menuRef.current?.contains(active)) buttonRef.current?.focus();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  const openWith = (where: "first" | "last") => {
    focusOnOpen.current = where;
    setOpen(true);
  };

  const onButtonKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openWith(e.key === "ArrowUp" ? "last" : "first");
    }
  };

  const onMenuKeyDown = (e: KeyboardEvent) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      e.preventDefault();
      list[(to + list.length) % list.length]?.focus();
    };
    if (e.key === "ArrowDown") move(i + 1);
    else if (e.key === "ArrowUp") move(i - 1);
    else if (e.key === "Home") move(0);
    else if (e.key === "End") move(list.length - 1);
    else if (e.key === "Escape") {
      // Handled here, so an enclosing drawer stays open.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      e.preventDefault();
      close();
    }
  };

  const setLanguage = async (next: Lang) => {
    if (next === lang) return;
    await savePrefs({ language: next });
    router.refresh();
  };

  return (
    <div className="relative mt-1.5 border-t border-border pt-1.5">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${t(lang, "account.menu")}: ${user.displayName}`}
        onClick={() => (open ? close() : openWith("first"))}
        onKeyDown={onButtonKeyDown}
        className="ring-focus flex w-full items-center gap-2.5 rounded-[10px] p-2 text-left transition-colors duration-(--dur-fast) hover:bg-surface-2 rail:justify-center rail:px-0"
      >
        <span
          aria-hidden="true"
          className="grid size-7 flex-none place-items-center rounded-full bg-fg text-xs font-bold text-bg"
        >
          {initial(user.displayName, user.email)}
        </span>
        <span className="min-w-0 text-[13px] leading-[1.3] rail:sr-only" aria-hidden="true">
          <span className="block truncate">{user.displayName}</span>
          <span className="block truncate text-[11.5px] text-subtle">{user.email}</span>
        </span>
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={t(lang, "account.menu")}
          onKeyDown={onMenuKeyDown}
          className="fade-up absolute bottom-full left-0 z-50 mb-2 w-[216px] rounded-xl border border-border bg-bg p-1.5 shadow-md rail:bottom-0 rail:left-full rail:mb-0 rail:ml-3"
        >
          <Link href="/profile" role="menuitem" tabIndex={-1} transitionTypes={[PAGE_NAV]} onClick={() => close(false)} className={menuItem}>
            <Icon name="profile" />
            {t(lang, "account.profile")}
          </Link>
          <Link href="/welcome?redo=1" role="menuitem" tabIndex={-1} transitionTypes={[PAGE_NAV]} onClick={() => close(false)} className={menuItem}>
            <Icon name="redo" />
            {t(lang, "account.redo")}
          </Link>
          <div role="group" aria-label={t(lang, "lang.label")} className="flex items-center gap-2.5 px-2.5 py-1.5 text-[13px] text-muted">
            <Icon name="language" />
            <span aria-hidden="true">{t(lang, "lang.label")}</span>
            <span className="ml-auto flex rounded-[7px] border border-border text-[11px]">
              {LANGS.map((v) => (
                <button
                  key={v}
                  type="button"
                  role="menuitemradio"
                  aria-checked={v === lang}
                  aria-label={LANG_NAME[v]}
                  lang={v}
                  tabIndex={-1}
                  onClick={() => setLanguage(v)}
                  className={
                    "ring-focus px-[7px] py-0.5 font-medium first:rounded-l-[6px] last:rounded-r-[6px] transition-colors duration-(--dur-fast) " +
                    (v === lang ? "bg-surface-2 text-fg" : "text-subtle hover:text-fg focus-visible:text-fg")
                  }
                >
                  {LANG_SHORT[v]}
                </button>
              ))}
            </span>
          </div>
          <div className="mt-1 border-t border-border pt-1">
            <SignOutButton lang={lang} role="menuitem" tabIndex={-1} className={menuItem}>
              <Icon name="signOut" />
              {t(lang, "nav.signOut")}
            </SignOutButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

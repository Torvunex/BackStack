"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button, PAGE_NAV } from "@/components/ui/Button";
import { authLinks } from "@/lib/access";
import { t, type Lang } from "@/lib/i18n";
import { Icon, itemClass, stagger } from "./parts";

const TRACK_PAGES = "/learn/track/";

/**
 * Whether `href` is the current nav item. Track lesson pages belong to "Your track" (/learn#track),
 * not to Foundations (/learn), even though they sit under /learn.
 */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/learn#track") return pathname.startsWith(TRACK_PAGES);
  if (pathname.startsWith(TRACK_PAGES)) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Top-level nav row; the current section gets a 2px emerald bar on its left edge.
 * `index` is its place in the list, for the drawer's staggered entrance.
 */
export function NavLink({ href, icon, index, children }: { href: string; icon: ReactNode; index: number; children: ReactNode }) {
  const active = isActive(usePathname(), href);
  return (
    <Link
      href={href}
      transitionTypes={[PAGE_NAV]}
      aria-current={active ? "page" : undefined}
      style={stagger(index)}
      className={
        `${itemClass} shell-link` +
        (active
          ? " bg-surface-2 font-semibold text-fg before:absolute before:inset-y-2 before:-left-2.5 before:w-0.5 before:rounded-full before:bg-accent"
          : "")
      }
    >
      {icon}
      <span>{children}</span>
    </Link>
  );
}

/** Signed-out sign-up and sign-in buttons; both bring the visitor back to the page they are on. */
export function AuthButtons({ lang }: { lang: Lang }) {
  const { register, login } = authLinks(usePathname());
  return (
    <>
      <Button variant="primary" size="sm" href={register} className="my-1 h-9">
        <Icon name="plus" />
        <span>{t(lang, "sidebar.signUp")}</span>
      </Button>
      <Button variant="quiet" size="sm" href={login} className="h-9">
        <Icon name="signIn" />
        <span>{t(lang, "nav.signIn")}</span>
      </Button>
    </>
  );
}

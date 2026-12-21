import Link from "next/link";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { t, type Lang } from "@/lib/i18n";

/** The next unfinished lesson (or other step), one click away. */
export function ContinueCard({ lang, href, title, label }: { lang: Lang; href: string; title: string; label?: string }) {
  return (
    <Link
      href={href}
      transitionTypes={[PAGE_NAV]}
      className="group ring-focus mt-6 flex items-center justify-between gap-4 rounded-lg bg-accent px-4 py-3.5 text-on-accent transition-[filter] hover:brightness-105"
    >
      <span className="min-w-0">
        <span className="block text-xs opacity-80">{label ?? t(lang, "learn.continue")}</span>
        <span className="mt-0.5 block truncate text-[15px] font-semibold">{title}</span>
      </span>
      <Icon name="arrow" className="size-4 flex-none transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}

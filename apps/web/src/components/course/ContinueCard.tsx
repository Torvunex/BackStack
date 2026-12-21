import Link from "next/link";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { t, type Lang } from "@/lib/i18n";

/** The next unfinished lesson, one click away. */
export function ContinueCard({ lang, href, title }: { lang: Lang; href: string; title: string }) {
  return (
    <Link
      href={href}
      transitionTypes={[PAGE_NAV]}
      className="group ring-focus mt-6 flex items-center justify-between gap-4 rounded-xl border border-border border-l-2 border-l-accent bg-surface px-4 py-3.5 transition-colors hover:bg-surface-2"
    >
      <span className="min-w-0">
        <span className="block text-xs text-muted">{t(lang, "learn.continue")}</span>
        <span className="mt-0.5 block truncate text-[15px] font-semibold text-fg">{title}</span>
      </span>
      <Icon name="arrow" className="size-4 flex-none text-fg transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}

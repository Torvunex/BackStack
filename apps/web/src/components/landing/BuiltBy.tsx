import { CommunityLink } from "@/components/community/CommunityLink";
import { t, type Lang } from "@/lib/i18n";

/** Who is behind the course, with the community link when one is set. */
export function BuiltBy({ lang, community }: { lang: Lang; community: string | null }) {
  return (
    <section className="border-t border-border py-14">
      <div className="flex max-w-xl items-start gap-4 rounded-xl border border-border bg-surface p-5">
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-fg text-lg font-bold text-bg"
        >
          R
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-fg">{t(lang, "about.title")}</h2>
          <p className="text-sm text-muted">{t(lang, "about.why")}</p>
          <CommunityLink lang={lang} url={community} variant="inline" />
        </div>
      </div>
    </section>
  );
}

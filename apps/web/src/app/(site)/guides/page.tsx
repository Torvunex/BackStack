import type { Metadata } from "next";
import Link from "next/link";
import { GUIDE_GROUPS } from "@backstack/shared";
import { guideHref, listGuides } from "@/lib/guides";
import { getPrefs } from "@/lib/prefsServer";
import { lessonMetadata } from "@/lib/site";
import { t } from "@/lib/i18n";
import { PAGE_NAV } from "@/components/ui/Button";

export const metadata: Metadata = lessonMetadata({ title: { en: t("en", "guides.title") }, summary: t("en", "guides.summary") }, "/guides");

export default async function GuidesPage() {
  const [{ lang }, guides] = await Promise.all([getPrefs(), listGuides()]);
  return (
    <div className="mx-auto max-w-[68ch]">
      <h1 className="text-3xl font-bold tracking-tight">{t(lang, "guides.title")}</h1>
      <p className="mt-2 text-muted">{t(lang, "guides.summary")}</p>
      {GUIDE_GROUPS.map((group) => {
        const inGroup = guides.filter((g) => g.group === group);
        if (inGroup.length === 0) return null;
        return (
          <section key={group} className="mt-8">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-subtle">{t(lang, `guides.group.${group}`)}</h2>
            <ul className="flex flex-col gap-2">
              {inGroup.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={guideHref(g.slug)}
                    transitionTypes={[PAGE_NAV]}
                    className="ring-focus block rounded-lg border border-border bg-surface px-4 py-3 transition-colors hover:border-border-strong"
                  >
                    <span className="block font-medium text-fg">{g.title.en}</span>
                    <span className="block text-sm text-muted">{g.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

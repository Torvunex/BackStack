import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { PAGE_NAV } from "@/components/ui/Button";

/** "01-health-check" becomes "Health check". */
export function challengeTitle(slug: string): string {
  const words = slug.replace(/^\d+-/, "").replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The Lab challenges that check this lesson, each linking to its page. */
export function ChallengeNote({ lang, slugs }: { lang: Lang; slugs: string[] }) {
  if (slugs.length === 0) return null;
  return (
    <section className="mt-10 rounded-xl border border-border-strong p-5">
      <h2 className="text-sm font-semibold">{t(lang, "track.challengeHeading")}</h2>
      {slugs.map((slug) => (
        <p key={slug} className="mt-1.5 text-sm text-muted">
          {t(lang, "track.challengeLine")}{" "}
          <Link href={`/lab/${slug}`} transitionTypes={[PAGE_NAV]} className="ring-focus font-medium text-fg underline underline-offset-4">
            {challengeTitle(slug)}
          </Link>
        </p>
      ))}
    </section>
  );
}

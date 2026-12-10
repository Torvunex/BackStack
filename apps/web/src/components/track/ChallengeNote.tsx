import { t, type Lang } from "@/lib/i18n";

/** "01-health-check" becomes "Health check". */
export function challengeTitle(slug: string): string {
  const words = slug.replace(/^\d+-/, "").replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The Lab is not open yet, so this names the coming challenges without linking anywhere. */
export function ChallengeNote({ lang, slugs }: { lang: Lang; slugs: string[] }) {
  if (slugs.length === 0) return null;
  return (
    <section className="mt-10 rounded-xl border border-dashed border-border-strong p-5">
      <h2 className="text-sm font-semibold">{t(lang, "track.challengeSoon")}</h2>
      {slugs.map((slug) => (
        <p key={slug} className="mt-1.5 text-sm text-muted">
          {t(lang, "track.challengeLine", { title: challengeTitle(slug) })}
        </p>
      ))}
    </section>
  );
}

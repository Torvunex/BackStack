import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { MDXRemote } from "next-mdx-remote/rsc";
import { trackMdxOptions } from "@/lib/mdx";
import { FLAVOR_COOKIE, parseFlavor } from "@/lib/codeFlavor";
import { getGuide, guideTrack } from "@/lib/guides";
import { getLesson } from "@/lib/content";
import { getTrackLesson } from "@/lib/tracks";
import { trackHref } from "@/lib/trackCourse";
import { getPrefs } from "@/lib/prefsServer";
import { getTrack } from "@/lib/session";
import { lessonMetadata } from "@/lib/site";
import { headingsFromSource } from "@/lib/lessonHeadings";
import { t } from "@/lib/i18n";
import { PAGE_NAV } from "@/components/ui/Button";
import { Icon } from "@/components/sidebar/parts";
import { trackComponents } from "@/components/track/trackMdx";
import { FlavorRoot, FlavorSwitch } from "@/components/track/FlavorSwitch";
import { headingComponents } from "@/components/lesson/Headings";
import { OnThisPage } from "@/components/lesson/OnThisPage";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = await getGuide(slug);
  return guide ? lessonMetadata(guide.meta, `/guides/${slug}`) : {};
}

/** A `track/<slug>` or `foundation/<slug>` entry as a link; null if that lesson is gone (the content test catches it). */
async function relatedLink(entry: string) {
  const [kind, slug] = entry.split("/") as [string, string];
  const lesson = kind === "track" ? await getTrackLesson(slug) : await getLesson(slug, "en");
  if (!lesson) return null;
  return { href: kind === "track" ? trackHref(slug) : `/learn/${slug}`, title: lesson.meta.title.en };
}

/** Public: no sign-in gate, no progress. */
export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = await getGuide(slug);
  if (!guide) notFound();
  const { meta, source } = guide;

  const [{ lang }, track, related] = await Promise.all([getPrefs(), getTrack(), Promise.all(meta.related.map(relatedLink))]);
  const shown = guideTrack(track);
  const [options, flavor] = await Promise.all([trackMdxOptions(shown), cookies().then((c) => parseFlavor(c.get(FLAVOR_COOKIE)?.value))]);
  const body = <MDXRemote source={source} options={options} components={{ ...trackComponents(shown), ...headingComponents() }} />;

  return (
    <div className="xl:mx-auto xl:grid xl:max-w-[calc(68ch+15rem)] xl:grid-cols-[minmax(0,68ch)_12rem] xl:gap-12">
      <article className="mx-auto max-w-[68ch] xl:mx-0">
        <Link href="/guides" transitionTypes={[PAGE_NAV]} className="ring-focus inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-fg">
          <Icon name="arrow" className="size-3.5 rotate-180" />
          {t(lang, "guides.back")}
        </Link>
        <header className="mt-5 mb-6">
          <h1 className="text-3xl font-bold tracking-tight">{meta.title.en}</h1>
          <p className="mt-2 text-muted">{meta.summary}</p>
          {track === null ? (
            <p className="mt-2 text-sm">
              <Link href="/learn#track" className="ring-focus text-accent-text underline underline-offset-4">
                {t(lang, "guides.pickTrack")}
              </Link>
            </p>
          ) : null}
        </header>
        {related.some(Boolean) ? (
          <nav aria-label={t(lang, "guides.related")} className="mb-6 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
            <p className="font-medium text-fg">{t(lang, "guides.related")}</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {related.map((r) =>
                r ? (
                  <li key={r.href}>
                    <Link href={r.href} className="ring-focus text-accent-text underline underline-offset-4">
                      {r.title}
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          </nav>
        ) : null}
        {shown === "node" ? (
          // As on a lesson page: one TypeScript / JavaScript choice for every code step.
          <FlavorRoot initial={flavor}>
            <FlavorSwitch lang={lang} label />
            <div className="lesson">{body}</div>
          </FlavorRoot>
        ) : (
          <div className="lesson">{body}</div>
        )}
      </article>
      <aside className="hidden xl:block">
        <OnThisPage lang={lang} headings={headingsFromSource(source)} />
      </aside>
    </div>
  );
}

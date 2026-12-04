import { t, type Lang } from "@/lib/i18n";

// Video host is not decided yet (see design spec, open questions): the embed base is configurable.
const EMBED_BASE = process.env.NEXT_PUBLIC_VIDEO_EMBED_BASE ?? "https://www.youtube-nocookie.com/embed/";

export function VideoPlayer({ lang, title, videoId }: { lang: Lang; title: string; videoId?: string }) {
  if (!videoId) {
    return (
      <div className="mb-6 flex aspect-video items-center justify-center rounded border border-dashed border-neutral-400 text-sm text-neutral-500 dark:border-neutral-600">
        {t(lang, "video.comingSoon")}
      </div>
    );
  }
  return (
    <div className="mb-6 aspect-video overflow-hidden rounded">
      <iframe
        className="h-full w-full"
        src={`${EMBED_BASE}${encodeURIComponent(videoId)}`}
        title={t(lang, "video.title", { title })}
        loading="lazy"
        allow="encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}

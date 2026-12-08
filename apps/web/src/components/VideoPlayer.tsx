import { t, type Lang } from "@/lib/i18n";

// Video host is not decided yet (see design spec, open questions): the embed base is configurable.
const EMBED_BASE = process.env.NEXT_PUBLIC_VIDEO_EMBED_BASE ?? "https://www.youtube-nocookie.com/embed/";

export function VideoPlayer({ lang, title, videoId }: { lang: Lang; title: string; videoId?: string }) {
  if (!videoId) return null;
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

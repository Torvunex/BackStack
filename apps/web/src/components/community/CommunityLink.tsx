import { t, type Lang } from "@/lib/i18n";

interface Props {
  lang: Lang;
  url: string | null;
  variant: "sidebar" | "inline" | "lesson";
}

const TEXT = { sidebar: "community.join", inline: "community.discord", lesson: "community.ask" } as const;

const CLASS = {
  sidebar: "ring-focus mx-1 mb-1 rounded px-2 py-1.5 text-[13px] text-muted transition-colors hover:text-fg",
  inline: "ring-focus rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline",
  lesson: "ring-focus rounded text-sm text-muted underline-offset-4 hover:text-fg hover:underline",
} as const;

/** An external link to the community. Renders nothing when no invite is configured. */
export function CommunityLink({ lang, url, variant }: Props) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={CLASS[variant]}>
      {t(lang, TEXT[variant])}
    </a>
  );
}

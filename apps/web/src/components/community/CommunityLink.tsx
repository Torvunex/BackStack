import { t, type Lang } from "@/lib/i18n";

interface Props {
  lang: Lang;
  url: string | null;
  variant: "sidebar" | "inline" | "lesson" | "footer";
}

const TEXT = { sidebar: "community.join", inline: "community.discord", lesson: "community.ask", footer: "community.join" } as const;

const CLASS = {
  sidebar: "ring-focus mx-1 mb-1 rounded px-2 py-1.5 text-[13px] text-muted transition-colors hover:text-fg",
  inline: "ring-focus rounded text-sm font-medium text-accent-text underline-offset-4 hover:underline",
  lesson: "ring-focus rounded text-sm text-muted underline-offset-4 hover:text-fg hover:underline",
  footer: "ring-focus rounded underline-offset-4 transition-colors hover:text-fg hover:underline",
} as const;

/**
 * An external link to the community. Renders nothing when no invite is configured.
 * The "lesson" variant brings its own paragraph, so a page without an invite has no empty one.
 */
export function CommunityLink({ lang, url, variant }: Props) {
  if (!url) return null;
  const link = (
    <a href={url} target="_blank" rel="noopener noreferrer" className={CLASS[variant]}>
      {t(lang, TEXT[variant])}
    </a>
  );
  return variant === "lesson" ? <p className="mt-6">{link}</p> : link;
}

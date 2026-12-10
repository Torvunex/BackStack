import { communityUrl } from "@/lib/community";
import { CommunityLink } from "./CommunityLink";

/**
 * The community link as a line of lesson text, for use inside MDX (which cannot pass props).
 * Reads the invite itself; `url` overrides it for tests. Renders nothing when no invite is set.
 */
export function CommunityNote({ url = communityUrl() }: { url?: string | null }) {
  if (!url) return null;
  return (
    <p>
      <CommunityLink lang="en" url={url} variant="inline" />
    </p>
  );
}

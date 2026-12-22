// The home page footer: who built it on the left, a few links on the right.
// The community link only appears when an invite is set (COMMUNITY_URL).
import Link from "next/link";
import { CommunityLink } from "@/components/community/CommunityLink";

export function HomeFooter({ community }: { community: string | null }) {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-6 text-[13px] text-muted">
        <span>Built by Rafi, a CS student at CUET.</span>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/learn" className="ring-focus rounded hover:text-fg">Learn</Link>
          <Link href="/lab" className="ring-focus rounded hover:text-fg">Lab</Link>
          <Link href="/privacy" className="ring-focus rounded hover:text-fg">Privacy</Link>
          <Link href="/terms" className="ring-focus rounded hover:text-fg">Terms</Link>
          <CommunityLink lang="en" url={community} variant="footer" />
        </nav>
      </div>
    </footer>
  );
}

import { ImageResponse } from "next/og";
import { SITE_DESCRIPTION } from "@/lib/site";
import { BRAND, Bars } from "./brand";

// The picture shown when a BackStack link is shared, for every page. It repeats the home
// page's headline so a preview says what the site is before anyone clicks.
export const alt = "BackStack: learn backend by running real servers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: BRAND.bg }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Bars size={44} />
        <div style={{ fontSize: 36, fontWeight: 600, color: BRAND.fg, letterSpacing: "-0.02em" }}>BackStack</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 84, fontWeight: 600, lineHeight: 1.04, letterSpacing: "-0.05em" }}>
          <div style={{ color: BRAND.fg }}>Learn backend by running</div>
          <div style={{ color: BRAND.muted }}>real servers</div>
        </div>
        <div style={{ fontSize: 32, color: BRAND.muted, maxWidth: 900, lineHeight: 1.35 }}>{SITE_DESCRIPTION}</div>
      </div>
    </div>,
    size,
  );
}

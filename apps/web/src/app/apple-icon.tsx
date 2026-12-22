import { ImageResponse } from "next/og";
import { BRAND, Bars } from "./brand";

// The home-screen icon for iPhone and iPad. iOS rounds the corners itself.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BRAND.bg }}>
      <Bars size={100} />
    </div>,
    size,
  );
}

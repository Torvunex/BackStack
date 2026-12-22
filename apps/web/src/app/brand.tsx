// Shared by apple-icon.tsx and opengraph-image.tsx: the logo mark drawn for next/og.
// Not a route: Next only treats the special file names in this folder as routes.

export const BRAND = { bg: "#16181b", fg: "#ece8e1", muted: "#a9a398", accent: "#f0a830" };

/** Three stacked bars, the last in the brand colour, `size` pixels wide. */
export function Bars({ size }: { size: number }) {
  const h = Math.round(size * 0.22);
  const gap = Math.round(size * 0.083);
  const bar = (w: number, color: string, opacity = 1) => (
    <div style={{ width: Math.round(size * w), height: h, background: color, opacity, borderRadius: Math.max(2, Math.round(h * 0.25)) }} />
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap, width: size }}>
      {bar(1, BRAND.fg)}
      {bar(0.75, BRAND.fg, 0.7)}
      {bar(0.5, BRAND.accent)}
    </div>
  );
}

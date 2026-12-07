// Pieces shared by the server sidebar and its client islands (no "use client": plain markup and strings).
import type { ReactNode } from "react";

// Thin single-colour line icons (24px grid, drawn with currentColor).
const paths = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  learn: <path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM20 19v3H6" />,
  lab: <path d="M9 3h6M10 3v6L4 19a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 19l-6-10V3" />,
  collapse: <path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />,

  flame: <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 1 1 2 2 3 2 0-2-1-4 0-6z" />,
  play: <path d="M5 3l14 9-14 9z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  signIn: <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
  theme: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18M12 7.5h4.5M12 12h6M12 16.5h4.5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  redo: <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />,
  signOut: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none ${className}`}
    >
      {paths[name]}
    </svg>
  );
}

/** One sidebar row: icon + label. In the rail the label turns sr-only and the icon centres. */
export const itemClass =
  "ring-focus relative flex items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13.5px] text-muted " +
  "transition-colors duration-(--dur-fast) hover:bg-surface-2 hover:text-fg rail:justify-center rail:px-0";

/** The "B" logo mark. */
export function LogoMark() {
  return (
    <span aria-hidden="true" className="grid size-6 flex-none place-items-center rounded-[7px] bg-fg text-xs font-extrabold text-bg">
      B
    </span>
  );
}

/** Segmented control (Light / Dark / Auto): the frame and one segment. */
export const segmentGroupClass = "ml-auto flex rounded-[7px] border border-border text-[11px]";
export const segmentClass = (on: boolean) =>
  "ring-focus px-[7px] py-0.5 font-medium first:rounded-l-[6px] last:rounded-r-[6px] transition-colors duration-(--dur-fast) " +
  (on ? "bg-surface-2 text-fg" : "text-subtle hover:text-fg focus-visible:text-fg");


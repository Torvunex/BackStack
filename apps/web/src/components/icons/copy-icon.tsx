import * as React from "react";
import { cn } from "@/lib/utils";

// Shapes from Lucide (ISC and MIT): https://lucide.dev/license

export interface CopyIconProps extends React.ComponentProps<"svg"> {
  /** "copied" merges the two sheets and draws a check. */
  state?: "idle" | "copied";
  /** Width and height in pixels. */
  size?: number;
  /** Accessible name. Without it the icon is hidden from screen readers. */
  label?: string;
}

const MOTION =
  "transition-[opacity,transform,stroke-dashoffset] duration-[250ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";

export function CopyIcon({ state = "idle", size = 24, label, className, ...props }: CopyIconProps) {
  const copied = state === "copied";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-state={state}
      className={cn("overflow-visible", className)}
      {...props}
    >
      <rect
        x="8"
        y="8"
        width="14"
        height="14"
        rx="2"
        className={MOTION}
        style={{ opacity: copied ? 0 : 1, transform: copied ? "translate(-3px, -3px)" : "translate(0px, 0px)" }}
      />
      <path
        d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
        className={MOTION}
        style={{ opacity: copied ? 0 : 1, transform: copied ? "translate(3px, 3px)" : "translate(0px, 0px)" }}
      />
      <path
        d="m4 12 5 5L20 6"
        pathLength={1}
        strokeDasharray={1}
        className={MOTION}
        style={{ opacity: copied ? 1 : 0, strokeDashoffset: copied ? 0 : 1, transitionDelay: copied ? "60ms" : "0ms" }}
      />
    </svg>
  );
}

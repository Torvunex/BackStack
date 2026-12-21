import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "quiet";
type Size = "sm" | "md";

interface Common {
  variant: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

type LinkButtonProps = Common & { href: string; loading?: never } & Omit<ComponentProps<typeof Link>, keyof Common | "href">;
type NativeButtonProps = Common & { href?: undefined; loading?: boolean } & Omit<ComponentProps<"button">, keyof Common>;
export type ButtonProps = LinkButtonProps | NativeButtonProps;

/**
 * Transition type for in-app navigations that should crossfade the page.
 * The layout's <ViewTransition> animates only transitions carrying it, so a
 * router.refresh() does not blink the page. Pass it to <Link transitionTypes>.
 */
export const PAGE_NAV = "page-nav";

// Shared look: pill shape, focus ring, press-in; hover lifts 1px via `translate`
// (a separate property from `transform`, so it composes with .press's scale).
// This transition list (utilities layer) wins over .press's (components layer).
const base =
  "ring-focus press relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-full font-medium " +
  "transition-[translate,transform,background-color,border-color,color,box-shadow] duration-(--dur-fast) ease-(--ease-out) " +
  "motion-safe:not-disabled:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-wait";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent not-disabled:hover:shadow-[0_0_0_3px_rgb(240_168_48/0.3)]",
  secondary: "border border-border-strong text-fg not-disabled:hover:border-subtle not-disabled:hover:bg-surface",
  quiet: "text-muted not-disabled:hover:bg-surface-2 not-disabled:hover:text-fg",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[13px]",
  md: "h-10 px-5 text-sm",
};

function classes(variant: Variant, size: Size, className?: string) {
  return [base, variants[variant], sizes[size], className].filter(Boolean).join(" ");
}

/** The site's one button family. Renders a `<Link>` when `href` is set. */
export function Button(props: ButtonProps) {
  if (props.href !== undefined) {
    const { variant, size = "md", className, children, transitionTypes = [PAGE_NAV], ...linkProps } = props;
    return (
      <Link {...linkProps} transitionTypes={transitionTypes} className={classes(variant, size, className)}>
        <span className="inline-flex items-center gap-2">{children}</span>
      </Link>
    );
  }

  const { variant, size = "md", className, children, loading = false, disabled, type = "button", ...buttonProps } = props;
  return (
    <button
      {...buttonProps}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes(variant, size, className)}
    >
      {/* The label stays in place (invisible) so the button keeps its width. */}
      <span className={loading ? "invisible inline-flex items-center gap-2" : "inline-flex items-center gap-2"}>{children}</span>
      {loading ? (
        <>
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
            <span className="size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />
          </span>
          {/* visibility:hidden drops the label from the accessibility tree; keep a name for screen readers. */}
          <span className="sr-only">{children}</span>
        </>
      ) : null}
    </button>
  );
}

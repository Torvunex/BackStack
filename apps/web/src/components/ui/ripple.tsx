"use client";

import { Children, cloneElement, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import {
  RippleButton,
  RippleButtonRipples,
  type RippleButtonProps,
} from "@animate-ui/react/primitives/buttons/ripple";
import { cn } from "@/lib/utils";

/** Ripple colour: dark ink on the amber fill, the text colour on everything else. */
export type RippleTone = "accent" | "fg";

const tones: Record<RippleTone, string> = {
  accent: "[--ripple-button-ripple-color:var(--on-accent)]",
  fg: "[--ripple-button-ripple-color:var(--fg)]",
};

// Plain button props: callers never use the few animation events Motion types differently.
type Props = Omit<ComponentProps<"button">, "children"> & {
  asChild?: boolean;
  tone?: RippleTone;
  /** Lighter press for a whole card or row (0.985) instead of a button (0.97). */
  soft?: boolean;
  children?: ReactNode;
};

/**
 * Every button on the site: a ripple spreads from where it was pressed and the button presses in on a
 * spring (Animate UI's Ripple Button). With `asChild` the single child (a `<Link>`) becomes the button.
 * Reduced motion keeps the ripple as a fade and drops the press.
 */
export function Ripple({ tone = "fg", soft = false, className, children, asChild = false, ...rest }: Props) {
  let content: ReactNode;
  if (asChild) {
    const child = Children.only(children) as ReactElement<{ children?: ReactNode }>;
    if (!isValidElement(child)) return null;
    content = cloneElement(child, undefined, child.props.children, <RippleButtonRipples key="ripples" />);
  } else {
    content = (
      <>
        {children}
        <RippleButtonRipples />
      </>
    );
  }
  const props = {
    ...rest,
    asChild,
    tapScale: soft ? 0.985 : 0.97,
    className: cn(tones[tone], className),
    children: content,
  } as unknown as RippleButtonProps;
  return <RippleButton {...props} />;
}

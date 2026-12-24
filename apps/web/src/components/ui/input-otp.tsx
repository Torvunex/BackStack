"use client";
import { useContext, type ComponentProps } from "react";
import { OTPInput, OTPInputContext } from "@animate-ui/react/primitives/input-otp";
import { cn } from "@/lib/utils";

/** Animate UI's input-otp: one real <input> under a row of boxes that show each character. */
export function InputOTP({
  className,
  containerClassName,
  ...props
}: ComponentProps<typeof OTPInput> & { containerClassName?: string }) {
  return (
    <OTPInput
      data-slot="code-input"
      containerClassName={cn("flex items-center gap-2 has-disabled:opacity-50", containerClassName)}
      spellCheck={false}
      className={cn("disabled:cursor-not-allowed", className)}
      {...props}
    />
  );
}

export function InputOTPGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="code-group" className={cn("flex items-center", className)} {...props} />;
}

export function InputOTPSlot({ index, className, ...props }: ComponentProps<"div"> & { index: number }) {
  const { char, hasFakeCaret, isActive } = useContext(OTPInputContext)?.slots[index] ?? {};
  return (
    <div
      data-slot="code-slot"
      data-active={isActive}
      className={cn(
        "relative flex size-10 items-center justify-center border-y border-r border-border-strong font-mono text-base text-fg transition-[border-color,box-shadow] outline-none first:rounded-l-lg first:border-l last:rounded-r-lg data-[active=true]:z-10 data-[active=true]:border-accent data-[active=true]:ring-2 data-[active=true]:ring-accent/40",
        className,
      )}
      {...props}
    >
      {char}
      {hasFakeCaret ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="caret-blink h-5 w-px bg-fg" />
        </div>
      ) : null}
    </div>
  );
}

export function InputOTPSeparator(props: ComponentProps<"div">) {
  return (
    <div data-slot="code-separator" role="separator" className="text-subtle" {...props}>
      -
    </div>
  );
}

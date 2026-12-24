// The last section of the home page: one line, the command box again, and the start button.
import Link from "next/link";
import type { HeroAction } from "@/lib/landing";
import { Ripple } from "@/components/ui/ripple";
import { CommandPill } from "./CommandPill";

export function FinalCta({ action, actionLabel }: { action: HeroAction; actionLabel: string }) {
  return (
    <section aria-labelledby="final-h" className="mx-auto max-w-6xl px-5 pb-24 pt-32 text-center md:pt-36">
      <h2 id="final-h" className="text-[clamp(2rem,5vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-fg">
        Your first check takes one command
      </h2>
      <div className="mt-9 flex justify-center">
        <CommandPill />
      </div>
      <div className="mt-7">
        <Ripple asChild tone="accent">
          <Link href={action.href} className="ring-focus press-colors inline-block rounded-[10px] bg-accent px-5 py-2.5 text-[15px] font-medium text-on-accent hover:brightness-105">
            {actionLabel}
          </Link>
        </Ripple>
      </div>
    </section>
  );
}

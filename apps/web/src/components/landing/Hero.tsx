// The top of the home page: the big headline, one line about BackStack, the command box,
// two buttons, and the sliding terminal window underneath.
import Link from "next/link";
import type { HeroAction } from "@/lib/landing";
import { Ripple } from "@/components/ui/ripple";
import { CommandPill } from "./CommandPill";
import { SlidingTerminal } from "./SlidingTerminal";

const button = "ring-focus press-colors rounded-[10px] border px-5 py-2.5 text-[15px] font-medium";

/** `action` is the visitor's next step: start, or continue where they stopped. */
export function Hero({ action, actionLabel }: { action: HeroAction; actionLabel: string }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-10 pt-20 text-center md:pt-24">
      <h1 className="mx-auto max-w-[15ch] text-[clamp(2.6rem,7.4vw,5.4rem)] font-semibold leading-[0.98] tracking-[-0.055em] text-fg">
        Learn backend by running <span className="text-subtle">real servers</span>
      </h1>
      <p className="mx-auto mt-6 max-w-[46ch] text-[clamp(1rem,1.6vw,1.15rem)] leading-relaxed text-muted">
        Short lessons, then challenges your own server has to pass. Node, Python or Go, free to start.
      </p>
      <div className="mt-9 flex justify-center">
        <CommandPill />
      </div>
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        <Ripple asChild tone="accent">
          <Link href={action.href} className={`${button} border-transparent bg-accent text-on-accent hover:brightness-105`}>
            {actionLabel}
          </Link>
        </Ripple>
        <Ripple asChild>
          <Link href="/lab" className={`${button} border-border bg-surface text-fg hover:bg-surface-2`}>
            Browse tasks
          </Link>
        </Ripple>
      </div>
      <SlidingTerminal />
    </section>
  );
}

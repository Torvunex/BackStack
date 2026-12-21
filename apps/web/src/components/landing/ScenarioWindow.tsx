"use client";
// "Read it, try it, prove it": a framed window with three tabs. Learn and Solve tick off
// their steps on the left, then show the result on the right. Review is marked Soon,
// because sharing work for review isn't built yet.
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { WindowBar } from "./SlidingTerminal";

type Tab = "learn" | "solve" | "review";

/** `solve` is a real challenge: its slug and the names of its checks. */
export function ScenarioWindow({ solve }: { solve: { slug: string; checks: string[] } }) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<Tab>("learn");
  const [ticked, setTicked] = useState(0);
  const [started, setStarted] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const scenes = {
    learn: { title: "~/learn/status-codes", steps: ["Read “Status codes and headers”", "Try it: pick the right code", "Mark the lesson done"] },
    solve: { title: `~/lab/${solve.slug}`, steps: ["Write the POST /todos route", "Run backstack-lab check", "Save the pass to your account"] },
    review: { title: "~/review", steps: ["Post your passing solution", "Others comment on lines", "Fix and post again"] },
  } as const;
  const scene = scenes[tab];

  // Start the first time the window is on screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setStarted(true); io.disconnect(); }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Tick the steps one by one whenever the tab changes (Review stays unticked).
  useEffect(() => {
    if (!started || tab === "review") return;
    if (reduce) { setTicked(3); return; }
    setTicked(0);
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setTicked(n);
      if (n >= 3) clearInterval(id);
    }, 650);
    return () => clearInterval(id);
  }, [tab, started, reduce]);

  const done = tab !== "review" && ticked >= 3;

  return (
    <section id="intro" aria-labelledby="scen-h" className="mx-auto max-w-6xl px-5 pt-28 md:pt-32">
      <h2 id="scen-h" className="text-[clamp(1.9rem,4vw,2.8rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-fg">
        Read it, try it, prove it
      </h2>
      <p className="mt-3.5 max-w-[56ch] leading-relaxed text-muted">
        Lessons end with a quick exercise in the browser. Challenges end with a check on your own computer.
      </p>
      <div ref={box} className="mt-10">
        <Tabs value={tab} onValueChange={(v) => { setTab(v as Tab); setTicked(0); }}>
          <TabsList variant="line" aria-label="Scenario" className="h-auto gap-1 p-0">
            {(["learn", "solve", "review"] as const).map((t) => (
              <TabsTrigger
                key={t}
                value={t}
                className="h-auto flex-none rounded-full border border-transparent px-3.5 py-1.5 text-sm capitalize text-muted after:hidden data-[state=active]:border-border data-[state=active]:bg-surface data-[state=active]:text-fg dark:data-[state=active]:border-border dark:data-[state=active]:bg-surface"
              >
                {t}
                {t === "review" ? <span className="rounded-full border border-border px-1.5 text-[11px] normal-case text-subtle">Soon</span> : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="mt-3 overflow-hidden rounded-[14px] border border-border bg-surface">
          <WindowBar title={scene.title} />
          <div className="grid min-h-[320px] md:grid-cols-[300px_1fr]">
            <ol className="grid content-start gap-3.5 border-b border-border p-5 md:border-b-0 md:border-r">
              {scene.steps.map((s, i) => {
                const on = i < ticked && tab !== "review";
                return (
                  <li key={s} className={cn("flex gap-2.5 text-sm transition-colors duration-300", on ? "text-fg" : "text-subtle")}>
                    <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors duration-300", on ? "border-accent bg-accent" : "border-border")}>
                      <svg viewBox="0 0 12 12" className={cn("w-2.5 transition-opacity", on ? "opacity-100" : "opacity-0")} fill="none" stroke="var(--on-accent)" strokeWidth="2" aria-hidden="true"><path d="M2.5 6.5l2.2 2L9.5 3.5" /></svg>
                    </span>
                    {s}
                    <span className="sr-only">{on ? " (done)" : ""}</span>
                  </li>
                );
              })}
            </ol>
            <div className="p-5" aria-live="polite">
              {tab === "review" ? (
                <p className="m-0 max-w-[44ch] text-[15px] leading-relaxed text-muted">
                  Review isn&apos;t built yet. The steps on the left are the plan, not something you can do today.
                </p>
              ) : done ? (
                <motion.div
                  key={tab}
                  initial={reduce ? false : { opacity: 0, filter: "blur(6px)", y: 4 }}
                  animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                >
                  {tab === "learn" ? <LearnResult /> : <SolveResult slug={solve.slug} checks={solve.checks} />}
                </motion.div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The first question of lesson 04's Try it exercise, answered. */
function LearnResult() {
  const options = ["200 OK", "404 Not Found", "500 Internal Server Error", "401 Unauthorized"];
  return (
    <div>
      <p className="mb-3.5 text-[15px] text-fg">A client asks for <code className="font-mono">/books/99</code>, and there&apos;s no book 99.</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => (
          <span key={o} className={cn("rounded-lg border bg-bg px-3.5 py-2 font-mono text-sm", i === 1 ? "border-ok text-ok" : "border-border text-muted")}>
            {o}{i === 1 ? " ✓" : ""}
          </span>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">404 means there is nothing at this address. It&apos;s a 4xx code: the client asked for something that isn&apos;t there.</p>
    </div>
  );
}

/** What backstack-lab prints when every check of the challenge passes. */
function SolveResult({ slug, checks }: { slug: string; checks: string[] }) {
  return (
    <div className="font-mono text-[13px] leading-[1.8]">
      <div><span className="text-subtle">$</span> npx backstack-lab check {slug}</div>
      {checks.map((c) => <div key={c} className="text-ok">✓ <span className="text-fg">{c}</span></div>)}
      <div className="text-ok">{checks.length} of {checks.length} checks passed</div>
    </div>
  );
}

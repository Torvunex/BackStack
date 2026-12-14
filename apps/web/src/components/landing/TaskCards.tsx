"use client";
// "Every lesson, runnable": one card per real Lab challenge. Each card plays one request
// from that challenge's checks (from lib/taskDemo.ts) when it scrolls into view, and again
// on hover or keyboard focus. Clicking a card opens the challenge.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { TaskDemo } from "@/lib/taskDemo";
import { cn } from "@/lib/utils";

export interface TaskCardData {
  slug: string;
  title: string;
  lessonTitle: string;
  demo: TaskDemo;
}

const TONE = { ok: "text-ok", warn: "text-warn", muted: "text-subtle" } as const;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function TaskCards({ tasks }: { tasks: TaskCardData[] }) {
  return (
    <section aria-labelledby="tasks-h" className="mx-auto max-w-6xl px-5 pt-28 md:pt-32">
      <h2 id="tasks-h" className="text-[clamp(1.9rem,4vw,2.8rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-fg">
        Every lesson, runnable
      </h2>
      <p className="mt-3.5 max-w-[56ch] leading-relaxed text-muted">
        Each challenge is a small server you write yourself. A card shows one request the checker sends it and what a passing server answers.
      </p>
      <ul className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
        {tasks.map((t, i) => (
          <li key={t.slug}><TaskCard task={t} delay={i * 180} /></li>
        ))}
        <li>
          <Link
            href="/lab"
            className="ring-focus flex h-full min-h-[180px] items-start rounded-xl border border-dashed border-border p-4 text-sm text-muted hover:text-fg"
          >
            See all challenges in the Lab
          </Link>
        </li>
      </ul>
    </section>
  );
}

function TaskCard({ task, delay }: { task: TaskCardData; delay: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLAnchorElement>(null);
  const run = useRef(0);
  const [typed, setTyped] = useState("");
  const [answered, setAnswered] = useState(false);
  const [active, setActive] = useState(false);
  const { demo } = task;
  const number = task.slug.slice(0, 2);
  const title = task.title;

  const play = async (wait = 0) => {
    const me = ++run.current;
    if (reduce) {
      setTyped(demo.request);
      setAnswered(true);
      return;
    }
    setAnswered(false);
    setTyped("");
    await sleep(wait);
    for (let i = 1; i <= demo.request.length; i++) {
      if (me !== run.current) return;
      setTyped(demo.request.slice(0, i));
      await sleep(14);
    }
    await sleep(250);
    if (me === run.current) setAnswered(true);
  };

  // Play once when the card first scrolls into view (so phones see it too).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        void play(delay);
        io.disconnect();
      }
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const start = () => { setActive(true); void play(); };
  const stop = () => setActive(false);

  return (
    <Link
      ref={ref}
      href={`/lab/${task.slug}`}
      onPointerEnter={start}
      onPointerLeave={stop}
      onFocus={start}
      onBlur={stop}
      className={cn(
        "ring-focus flex h-full flex-col gap-3 rounded-xl border bg-surface p-4 transition-colors duration-300",
        active ? "border-accent/60" : "border-border",
      )}
    >
      <div>
        <h3 className="text-[15px] font-medium tracking-[-0.01em] text-fg">{number} · {title}</h3>
        <p className="mt-0.5 text-[13px] text-muted">After &ldquo;{task.lessonTitle}&rdquo;</p>
      </div>
      <div aria-hidden="true" className="min-h-[96px] rounded-lg border border-border bg-bg px-3 py-2.5 font-mono text-xs leading-[1.65]">
        <div className="break-all text-fg"><span className="text-subtle">→ </span>{typed}</div>
        {answered ? (
          <motion.div
            initial={reduce ? false : { opacity: 0, filter: "blur(4px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.3 }}
          >
            <div className={TONE[demo.tone]}>← {demo.status}</div>
            {demo.body.map((line) => <div key={line} className="break-all text-subtle">{line}</div>)}
          </motion.div>
        ) : null}
      </div>
      {/* What the card plays, for screen readers. */}
      <span className="sr-only">Example check: {demo.request}, expects {demo.status}.</span>
    </Link>
  );
}

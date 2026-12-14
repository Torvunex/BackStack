"use client";
// "Share it for review": a preview of a feature that isn't built yet, and it says so.
// An example solution to challenge 06 with two example comments that slide in under
// their lines when the window scrolls into view, like a pull request review.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { WindowBar } from "./SlidingTerminal";

type Line = { n: number; code: React.ReactNode; added?: boolean; comment?: React.ReactNode };

const s = (text: string) => <span className="text-ok">{text}</span>;
const w = (text: string) => <span className="text-warn">{text}</span>;

const LINES: Line[] = [
  { n: 12, code: <>app.post({s('"/login"')}, async (req, res) =&gt; {"{"}</> },
  { n: 13, code: <>  const user = await findUser(req.body.email);</> },
  {
    n: 14,
    added: true,
    code: <>  if (!user) return res.status({w("404")}).json({"{"} error: {s('"No such user"')} {"}"});</>,
    comment: <>A <b className="font-medium text-fg">404</b> here tells strangers which emails have accounts. Answer <b className="font-medium text-fg">401</b> with the same message as a wrong password.</>,
  },
  { n: 15, code: <>  const ok = await bcrypt.compare(req.body.password, user.hash);</> },
  {
    n: 16,
    added: true,
    code: <>  if (!ok) return res.status({w("401")}).json({"{"} error: {s('"Wrong password"')} {"}"});</>,
    comment: <>Nice, <b className="font-medium text-fg">bcrypt.compare</b> is the right call. Make this message match line 14&apos;s.</>,
  },
  { n: 17, code: <>  res.json({"{"} token: sign(user.id) {"}"});</> },
];

export function ReviewLane() {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      if (reduce) { setShown(2); return; }
      setTimeout(() => setShown(1), 700);
      setTimeout(() => setShown(2), 1400);
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduce]);

  let commentIndex = 0;
  return (
    <section aria-labelledby="rev-h" className="mx-auto max-w-6xl px-5 pt-28 md:pt-32">
      <h2 id="rev-h" className="flex flex-wrap items-center gap-3 text-[clamp(1.9rem,4vw,2.8rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-fg">
        Share it for review
        <span className="rounded-full border border-border px-2.5 py-0.5 text-[13px] font-normal tracking-normal text-subtle">Coming soon</span>
      </h2>
      <p className="mt-3.5 max-w-[56ch] leading-relaxed text-muted">
        Not built yet. The plan: post a passing solution and other learners leave comments on the lines, like a pull request.
      </p>
      <div ref={box} className="mt-10 overflow-hidden rounded-[14px] border border-border bg-surface font-mono text-[13px]">
        <WindowBar title="06-protected-notes / server.js" />
        <div className="overflow-x-auto py-2.5">
          {LINES.map((line) => {
            const index = line.comment ? commentIndex++ : -1;
            return (
              <div key={line.n}>
                <div className={cn("grid min-w-max grid-cols-[44px_1fr] pr-3.5 leading-[1.85]", line.added && "bg-ok/10")}>
                  <span className="select-none pr-3.5 text-right text-subtle">{line.n}</span>
                  <code className="whitespace-pre text-fg">{line.code}</code>
                </div>
                <AnimatePresence initial={false}>
                  {line.comment && index < shown ? (
                    <motion.div
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      transition={{ type: "spring", stiffness: 200, damping: 26 }}
                      className="overflow-hidden"
                    >
                      <div className="mx-3.5 my-2 rounded-[10px] border border-border bg-surface-2 px-3 py-2.5 font-sans text-sm leading-normal text-muted sm:ml-[58px]">
                        <div className="mb-0.5 text-xs text-subtle">Example comment</div>
                        {line.comment}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-[13px] text-subtle">The code and comments above are an example, not real submissions.</p>
    </section>
  );
}

"use client";
// The big window under the hero. Three panes slide like tiling windows:
// 1. the lesson's goal, 2. a terminal typing the real backstack-lab check command,
// 3. what the server answered. It loops, pauses off-screen, and has a Pause button.
// With reduced motion it shows the finished state and stays still.
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { Ripple } from "@/components/ui/ripple";

const COMMAND = "npx backstack-lab check 01-health-check";

/** What the checker prints after the command, line by line (same wording as the real CLI). */
const OUTPUT = [
  { text: "Starting your server: node server.js", tone: "muted" },
  { text: "✓ GET /health answers 200 with ok", tone: "ok" },
  { text: "✓ An unknown path answers 404", tone: "ok" },
  { text: "2 of 2 checks passed", tone: "ok" },
  { text: "Saved to your account.", tone: "muted" },
] as const;

/** 0: lesson + terminal, 1: typing, 2: terminal + response. On phones one pane at a time. */
type Stage = 0 | 1 | 2;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function SlidingTerminal() {
  const reduce = useReducedMotion();
  // Start the same on server and client; the effect below decides what to show.
  const [stage, setStage] = useState<Stage>(0);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Only run while the window is on screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduce) {
      // Reduced motion: show the finished state and stay still.
      setStage(2); setTyped(COMMAND); setShown(OUTPUT.length);
      return;
    }
    if (paused || !visible) return;
    let stop = false;
    const step = async (ms: number) => {
      await sleep(ms);
      return !stop;
    };
    (async () => {
      while (!stop) {
        setStage(0); setTyped(""); setShown(0);
        if (!(await step(2600))) return;
        setStage(1);
        if (!(await step(500))) return;
        for (let i = 1; i <= COMMAND.length; i++) {
          setTyped(COMMAND.slice(0, i));
          if (!(await step(28 + Math.random() * 40))) return;
        }
        if (!(await step(400))) return;
        setShown(1);
        if (!(await step(900))) return;
        setStage(2);
        for (let i = 2; i <= OUTPUT.length; i++) {
          if (!(await step(i === 2 ? 800 : 480))) return;
          setShown(i);
        }
        if (!(await step(4200))) return;
      }
    })();
    return () => { stop = true; };
  }, [reduce, paused, visible]);

  return (
    <div ref={box} data-s={stage} className="group/stage mx-auto mt-14 max-w-[1040px] text-left">
      <div
        role="img"
        aria-label="Animation: a lesson, then the backstack-lab command checking a server, then the server's reply: 200 OK and 2 of 2 checks passed."
        className="overflow-hidden rounded-[14px] border border-border bg-surface shadow-[0_30px_80px_-40px_rgb(0_0_0/0.6)]"
      >
        <WindowBar title="~/lab/01-health-check">
          {reduce ? null : (
            <Ripple
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="ring-focus press-colors rounded-md border border-border px-2 py-0.5 font-mono text-[11px] text-muted hover:text-fg"
            >
              {paused ? "Play" : "Pause"}
            </Ripple>
          )}
        </WindowBar>
        <div className="flex h-[300px] md:h-[340px]" aria-hidden="true">
          <Pane
            className={cn(
              "group-data-[s=0]/stage:basis-full group-data-[s=0]/stage:opacity-100",
              "md:group-data-[s=0]/stage:basis-[36%] md:group-data-[s=1]/stage:basis-[36%] md:group-data-[s=1]/stage:opacity-100",
            )}
          >
            <Label>Lesson 04 · Your first server</Label>
            <div className="space-y-3 font-sans text-sm leading-relaxed text-muted">
              <p><strong className="font-medium text-fg">Goal:</strong> answer <Code>GET /health</Code> with <Code>200</Code> and <Code>{'{"status":"ok"}'}</Code>.</p>
              <p>Hosting tools call this route every few seconds. If it stops answering, they restart your server.</p>
              <p>Anything else should answer <Code>404</Code>.</p>
            </div>
          </Pane>
          <Pane
            className={cn(
              "group-data-[s=1]/stage:basis-full group-data-[s=1]/stage:opacity-100",
              "md:group-data-[s=0]/stage:basis-[64%] md:group-data-[s=0]/stage:opacity-100 md:group-data-[s=1]/stage:basis-[64%] md:group-data-[s=2]/stage:basis-[52%] md:group-data-[s=2]/stage:opacity-100",
            )}
          >
            <Label>Your terminal</Label>
            <div className="whitespace-pre-wrap">
              <span className="text-subtle">$ </span>{typed}
              {stage === 1 && shown === 0 && !reduce ? <span className="ml-px inline-block h-[15px] w-[7px] animate-pulse bg-fg align-[-2px]" /> : null}
            </div>
            {OUTPUT.slice(0, shown).map((l) => (
              <div key={l.text} className={l.tone === "ok" ? "text-ok" : "text-muted"}>{l.text}</div>
            ))}
          </Pane>
          <Pane className="group-data-[s=2]/stage:basis-full group-data-[s=2]/stage:opacity-100 md:group-data-[s=2]/stage:basis-[48%]">
            <Label>What your server answered</Label>
            <Response method="GET" path="/health" status="200 OK" tone="ok" ms={3} body={<>{"{ "}<span className="text-ok">&quot;status&quot;</span>: <span className="text-ok">&quot;ok&quot;</span>{" }"}</>} />
            <Response method="GET" path="/no-such-path" status="404 Not Found" tone="muted" ms={1} />
          </Pane>
        </div>
      </div>
    </div>
  );
}

/** Title bar with the three dots, shared by the framed windows on the home page. */
export function WindowBar({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex h-10 items-center gap-[7px] border-b border-border bg-surface-2 px-3.5 font-mono text-xs text-muted">
      <span className="size-2.5 rounded-full bg-border-strong" />
      <span className="size-2.5 rounded-full bg-border-strong" />
      <span className="size-2.5 rounded-full bg-border-strong" />
      <span className="mx-auto truncate">{title}</span>
      {children}
    </div>
  );
}

function Pane({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "min-w-0 shrink-0 grow-0 basis-0 overflow-hidden border-r border-border opacity-0 last:border-r-0",
        "transition-[flex-basis,opacity] duration-700 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none",
        className,
      )}
    >
      <div className="h-full min-w-[280px] px-5 py-[18px] font-mono text-[13px] leading-[1.7]">{children}</div>
    </div>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => <div className="mb-2.5 font-sans text-xs text-subtle">{children}</div>;
const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-surface-2 px-1.5 py-px font-mono text-[12.5px] text-fg">{children}</code>;

function Response({ method, path, status, tone, ms, body }: { method: string; path: string; status: string; tone: "ok" | "muted"; ms: number; body?: React.ReactNode }) {
  return (
    <div className="mb-3 rounded-[10px] border border-border bg-bg px-3.5 py-3">
      <div><span className="text-muted">{method}</span> {path}</div>
      <div className="mt-1 flex items-center gap-2">
        <span className={cn("rounded-full border px-2 text-xs", tone === "ok" ? "border-ok text-ok" : "border-border text-subtle")}>{status}</span>
        <span className="text-xs text-subtle">{ms} ms</span>
      </div>
      {body ? <div className="mt-1.5">{body}</div> : null}
    </div>
  );
}

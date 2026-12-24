"use client";
// The small windows that ride on the home page's rolling ring (RollingWindows.tsx).
// The number cards show real counts from the course; the others are tiny live demos.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { savePrefs } from "@/lib/prefs";
import { nextTheme } from "@/lib/theme";
import { revealOrigin, switchTheme } from "@/lib/themeSwitch";
import { cn } from "@/lib/utils";
import { Ripple } from "@/components/ui/ripple";

/** Card frame: a quiet label on top, content below. */
export function OrbitCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="w-60 rounded-[14px] border border-border bg-surface px-4 pb-4 pt-3.5 text-left">
      <div className="mb-2.5 text-xs text-subtle">{label}</div>
      {children}
    </div>
  );
}

/** A count that rolls up from 0 once `start` turns true. */
export function NumberCard({ label, value, start, note }: { label: string; value: number; start: boolean; note: React.ReactNode }) {
  return (
    <OrbitCard label={label}>
      <AnimatedNumber value={start ? value : 0} className="text-[40px] font-semibold leading-none tracking-[-0.04em] tabular-nums" />
      <span className="sr-only">{value}</span>
      <div className="mt-2 text-[13px] text-muted">{note}</div>
    </OrbitCard>
  );
}

const CODES = [
  { text: "200 OK", tone: "text-ok" },
  { text: "201 Created", tone: "text-ok" },
  { text: "401 Unauthorized", tone: "text-warn" },
  { text: "404 Not Found", tone: "text-subtle" },
  { text: "409 Conflict", tone: "text-warn" },
  { text: "422 Unprocessable", tone: "text-warn" },
  { text: "500 Server Error", tone: "text-err" },
];

/** Cycles through the status codes the lessons teach. */
export function StatusCard({ running }: { running: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setI((n) => (n + 1) % CODES.length), 1800);
    return () => clearInterval(id);
  }, [running]);
  const code = CODES[i];
  return (
    <OrbitCard label="Status codes">
      <div className="relative h-8 overflow-hidden font-mono text-[22px]">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={code.text}
            className={code.tone}
            initial={{ opacity: 0, filter: "blur(6px)", y: 8 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            exit={{ opacity: 0, filter: "blur(6px)", y: -8 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            {code.text}
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-2 text-[13px] text-muted">You&apos;ll send all of these</div>
    </OrbitCard>
  );
}

/** A switch that really changes the site's theme, the same way the theme button does. */
export function ThemeCard() {
  const router = useRouter();
  const [dark, setDark] = useState(true);
  // Follow the page: the theme button in the nav can change it too.
  useEffect(() => {
    const read = () => setDark(document.documentElement.dataset.theme !== "light");
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  const toggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = nextTheme(dark ? "dark" : "light", false);
    await switchTheme(next, revealOrigin(e));
    await savePrefs({ theme: next });
    router.refresh();
  };
  return (
    <OrbitCard label="Theme">
      <Ripple type="button" role="switch" aria-checked={dark} onClick={toggle} className="ring-focus flex items-center gap-2.5 rounded py-1 text-sm">
        <span className={cn("relative h-5 w-[34px] rounded-full border border-border transition-colors", dark ? "bg-fg" : "bg-surface-2")}>
          <span className={cn("absolute left-0.5 top-0.5 size-3.5 rounded-full transition-transform duration-300", dark ? "translate-x-3.5 bg-bg" : "bg-muted")} />
        </span>
        Dark theme
      </Ripple>
      <div className="mt-2 text-[13px] text-muted">This one works. Try it.</div>
    </OrbitCard>
  );
}

/** A "pass saved" message that pops in and out. */
export function ToastCard({ running }: { running: boolean }) {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setShown(false);
      setTimeout(() => setShown(true), 900);
    }, 3600);
    return () => clearInterval(id);
  }, [running]);
  return (
    <OrbitCard label="Notification">
      <div className="h-11">
        <AnimatePresence>
          {shown ? (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="flex items-center justify-between rounded-[10px] border border-border bg-surface-2 px-3 py-2.5 text-sm"
            >
              Pass saved to your account <span className="text-subtle" aria-hidden="true">✕</span>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </OrbitCard>
  );
}

/** An example progress bar, labelled as an example: it is nobody's real progress. */
export function ProgressCard({ start, total }: { start: boolean; total: number }) {
  const reduce = useReducedMotion();
  const done = Math.min(4, total);
  return (
    <OrbitCard label="Progress (example)">
      <div className="flex justify-between text-sm">
        <span>Foundations</span>
        <span className="font-mono text-muted">{start ? done : 0} of {total}</span>
      </div>
      <div className="mt-3 h-[5px] overflow-hidden rounded-full bg-surface-2">
        <motion.div
          className="h-full rounded-full bg-accent"
          initial={{ width: 0 }}
          animate={{ width: start ? `${(done / total) * 100}%` : 0 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 60, damping: 18 }}
        />
      </div>
    </OrbitCard>
  );
}

/** A lesson's three steps as real checkboxes. */
export function StepsCard() {
  return (
    <OrbitCard label="A lesson's steps">
      <div className="grid gap-2 text-[13px] text-muted">
        {["Read it", "Try it", "Mark it done"].map((s, i) => (
          <label key={s} className="flex cursor-pointer items-center gap-2.5">
            <input type="checkbox" defaultChecked={i < 2} className="accent-(--accent)" /> {s}
          </label>
        ))}
      </div>
    </OrbitCard>
  );
}

"use client";
// The command box in the hero: package-manager tabs above a "$ npx backstack-lab list"
// line with a Copy button. The command is real: backstack-lab is published on npm.
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CopyIcon } from "@/components/icons/copy-icon";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Ripple } from "@/components/ui/ripple";

/** The same command for each package manager. */
export const COMMANDS = {
  npm: "npx backstack-lab list",
  pnpm: "pnpm dlx backstack-lab list",
  yarn: "yarn dlx backstack-lab list",
  bun: "bunx backstack-lab list",
} as const;
type Manager = keyof typeof COMMANDS;

export function CommandPill() {
  const [manager, setManager] = useState<Manager>("npm");
  const [copied, setCopied] = useState(false);
  const reduce = useReducedMotion();
  const command = COMMANDS[manager];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // The browser refused (no permission or no secure context); the command stays visible to copy by hand.
    }
  };

  return (
    <div className="inline-block w-full max-w-[400px] text-left">
      <Tabs value={manager} onValueChange={(v) => setManager(v as Manager)}>
        <TabsList variant="line" aria-label="Package manager" className="h-auto gap-0.5 p-0 pl-1">
          {(Object.keys(COMMANDS) as Manager[]).map((m) => (
            <TabsTrigger
              key={m}
              value={m}
              className="h-auto flex-none rounded-md px-2 py-0.5 font-mono text-xs text-subtle after:hidden data-[state=active]:bg-surface-2 data-[state=active]:text-fg dark:data-[state=active]:bg-surface-2"
            >
              {m}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="mt-2 flex items-center gap-3 rounded-xl border border-border bg-surface py-2.5 pl-4 pr-2.5 font-mono text-sm">
        <span className="text-subtle" aria-hidden="true">$</span>
        <span className="relative min-w-0 flex-1 overflow-hidden whitespace-nowrap">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.code
              key={command}
              className="block truncate"
              initial={reduce ? false : { opacity: 0, filter: "blur(6px)", y: 3 }}
              animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
              exit={reduce ? undefined : { opacity: 0, filter: "blur(6px)", y: -3 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
            >
              {command}
            </motion.code>
          </AnimatePresence>
        </span>
        <Ripple
          type="button"
          onClick={copy}
          className="ring-focus press-colors grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-muted hover:text-fg"
          aria-label={copied ? "Copied" : "Copy command"}
        >
          <CopyIcon state={copied ? "copied" : "idle"} size={15} />
        </Ripple>
      </div>
      {/* Screen readers hear the result of copying. */}
      <span className="sr-only" aria-live="polite">{copied ? "Copied to clipboard" : ""}</span>
    </div>
  );
}

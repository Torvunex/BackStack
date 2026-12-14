export type CheckLine = { name: string; ok: boolean; message: string; serverFault?: boolean };

/** Colour only on a real terminal, and never when NO_COLOR is set. */
export function useColor(env: Record<string, string | undefined>, isTTY: boolean | undefined): boolean {
  return Boolean(isTTY) && !("NO_COLOR" in env && env.NO_COLOR !== undefined);
}

export function formatCheck(check: CheckLine, color: boolean): string {
  const text = check.message ? `${check.name} — ${check.message}` : check.name;
  if (!color) return `${check.ok ? "PASS" : "FAIL"} ${text}`;
  return check.ok ? `\u001b[32m✓\u001b[0m ${text}` : `\u001b[31m✗\u001b[0m ${text}`;
}

export function summaryLine(checks: { ok: boolean }[]): string {
  return `${checks.filter((c) => c.ok).length} of ${checks.length} checks passed`;
}

import type { NextFunction, Request, Response } from "express";

const MAX_MESSAGE = 300;

/**
 * One readable line per unexpected error: method, path, status, error name and code, message, and where it
 * was thrown. Never the query string, body, headers or cookies (they carry codes, passwords and sessions),
 * and never a database error's `detail`, which repeats row values such as email addresses.
 */
export function formatErrorLine(err: unknown, req: Request, status: number): string {
  const path = req.originalUrl.split("?")[0];
  const head = `API error: ${req.method} ${path} ${status}`;
  if (!(err instanceof Error)) return `${head} ${clean(String(err))}`;
  const code = (err as { code?: unknown }).code;
  const name = typeof code === "string" || typeof code === "number" ? `${err.name} ${code}` : err.name;
  const where = err.stack?.split("\n").find((l) => l.trim().startsWith("at "))?.trim();
  return `${head} ${name}: ${clean(err.message)}${where ? ` ${clean(where)}` : ""}`;
}

function clean(text: string): string {
  const oneLine = text
    .replace(/\/\/[^\s:/@]+:[^\s@]+@/g, "//[redacted]@")
    .replace(/\s+/g, " ")
    .trim();
  return oneLine.length > MAX_MESSAGE ? `${oneLine.slice(0, MAX_MESSAGE)}…` : oneLine;
}

/** Express error handler: JSON answers, and a log line for anything that is not the visitor's mistake. */
export function errorHandler(log: (line: string) => void = console.error) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number })?.status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      // Body-parser errors: malformed JSON, oversized body, etc.
      return res.status(status).json({ error: "Invalid request body" });
    }
    log(formatErrorLine(err, req, 500));
    res.status(500).json({ error: "Internal server error" });
  };
}

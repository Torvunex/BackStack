import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { NextFunction, Request, Response } from "express";
import { ipKeyGenerator } from "express-rate-limit";

/** Headers the web app's proxy adds when it forwards a request to this API. */
export const PROXY_SECRET_HEADER = "x-proxy-secret";
export const CLIENT_IP_HEADER = "x-client-ip";

const digest = (s: string) => createHash("sha256").update(s).digest();

/**
 * The visitor's IP as reported by our own web proxy, or null if the request
 * didn't come through it. Only a matching secret makes the header trustworthy;
 * anyone calling the API directly could otherwise claim any IP.
 */
export function proxiedClientIp(req: Request, secret: string | undefined): string | null {
  if (!secret) return null;
  const given = req.get(PROXY_SECRET_HEADER);
  if (!given || !timingSafeEqual(digest(given), digest(secret))) return null;
  const ip = req.get(CLIENT_IP_HEADER)?.trim();
  return ip && isIP(ip) ? ip : null;
}

/**
 * Says which address the rate limiter is keyed on, so the proxy setup can be
 * checked from outside: "visitor" (trusted forwarded IP) or "connection".
 * Reveals neither the address nor the secret.
 */
export const RATE_LIMIT_SOURCE_HEADER = "x-ratelimit-source";
export const rateLimitSource = (secret: string | undefined) => (req: Request, res: Response, next: NextFunction) => {
  res.setHeader(RATE_LIMIT_SOURCE_HEADER, proxiedClientIp(req, secret) ? "visitor" : "connection");
  next();
};

/** Rate-limit key: the proxied visitor IP when trusted, else the connecting IP. */
export const rateLimitKey = (secret: string | undefined) => (req: Request) =>
  ipKeyGenerator(proxiedClientIp(req, secret) ?? req.ip ?? "unknown");

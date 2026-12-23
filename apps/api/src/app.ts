import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import type { Db } from "./db/index.js";
import { authRouter } from "./auth/routes.js";
import { passwordRouter } from "./auth/password.js";
import type { Mailer } from "./auth/mailer.js";
import { onboardingRouter } from "./onboarding/routes.js";
import { progressRouter } from "./progress/routes.js";
import { tracksRouter } from "./tracks/routes.js";
import { labRouter } from "./lab/routes.js";

export interface AppDeps {
  pingDb: () => Promise<string>;
  /** Deployed git commit (Render sets RENDER_GIT_COMMIT); shown shortened on /api/health. */
  commit?: string;
  /** How long /api/health waits for the database before answering 503. Default 3000 ms. */
  healthTimeoutMs?: number;
  webOrigin?: string;
  db?: Db;
  loginLimit?: number;
  /** Failed logins allowed per account per 15 minutes, from any IP. */
  loginAccountLimit?: number;
  /** Sign-ups allowed per IP per hour. */
  registerLimit?: number;
  /** Real lesson slugs; progress for any other slug is rejected. */
  lessonSlugs?: ReadonlySet<string>;
  /** Shared with the web proxy; when it matches, rate limits use the forwarded visitor IP. */
  proxySecret?: string;
  /** Number of reverse-proxy hops to trust for the client IP (0 = none). */
  trustProxy?: number;
  /** Sends password reset emails; null or absent turns password reset off. */
  mailer?: Mailer | null;
  /** Forgot-password requests allowed per visitor per hour. */
  forgotLimit?: number;
  /** Lab link codes allowed per visitor per hour. */
  labLinkStartLimit?: number;
  /** Lab link token polls allowed per visitor per minute. */
  labLinkTokenLimit?: number;
  /** Lab pass saves allowed per visitor per minute. */
  labPassLimit?: number;
  /** Lab link confirmations allowed per signed-in user per 10 minutes. */
  labLinkConfirmLimit?: number;
  /** Lab run updates allowed per visitor per minute. */
  labRunLimit?: number;
}

export function createApp(deps: AppDeps) {
  const app = express();
  if (deps.trustProxy) app.set("trust proxy", deps.trustProxy);
  app.use(helmet());
  const webOrigin = deps.webOrigin ?? "http://localhost:3000";
  app.use(cors({ origin: webOrigin, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "100kb" }));

  // Liveness only: no database query. The keep-awake job (.github/workflows/keep-api-awake.yml) calls this,
  // so Render's free instance stays up without also keeping Neon's database compute awake around the clock.
  app.get("/api/v1/live", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  // Readiness: the API is up and the database answers. 503 when it doesn't, within healthTimeoutMs,
  // so an uptime monitor gets an answer instead of a hang. `commit` shows which version Render runs.
  const commit = deps.commit ? deps.commit.slice(0, 7) : null;
  const healthTimeoutMs = deps.healthTimeoutMs ?? 3000;
  const health = async (_req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        deps.pingDb(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("database ping timed out")), healthTimeoutMs);
        }),
      ]);
      res.status(200).json({ status: "ok", db: "ok", commit });
    } catch {
      res.status(503).json({ status: "error", db: "down", commit });
    } finally {
      clearTimeout(timer);
    }
  };
  app.get("/api/health", health);
  app.get("/api/v1/health", health);

  if (deps.db) {
    const loginLimit = deps.loginLimit ?? 10;
    app.use(
      "/api/v1/auth/password",
      passwordRouter(deps.db, {
        mailer: deps.mailer ?? null,
        webOrigin,
        forgotLimit: deps.forgotLimit ?? 5,
        changeLimit: loginLimit,
        proxySecret: deps.proxySecret,
      }),
    );
    app.use("/api/v1/auth", authRouter(deps.db, { secure: process.env.NODE_ENV === "production", loginLimit, loginAccountLimit: deps.loginAccountLimit ?? 20, registerLimit: deps.registerLimit ?? 10, proxySecret: deps.proxySecret }));
    app.use("/api/v1/onboarding", onboardingRouter(deps.db));
    app.use("/api/v1/progress", progressRouter(deps.db, deps.lessonSlugs));
    app.use("/api/v1/tracks", tracksRouter(deps.db));
    app.use(
      "/api/v1/lab",
      labRouter(deps.db, {
        proxySecret: deps.proxySecret,
        startLimit: deps.labLinkStartLimit ?? 10,
        tokenLimit: deps.labLinkTokenLimit ?? 60,
        passLimit: deps.labPassLimit ?? 60,
        confirmLimit: deps.labLinkConfirmLimit ?? 20,
        runLimit: deps.labRunLimit ?? 60,
      }),
    );
  }

  // Keep every response JSON; Express's defaults are HTML pages.
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Not found" });
  });
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number })?.status;
    if (typeof status === "number" && status >= 400 && status < 500) {
      // Body-parser errors: malformed JSON, oversized body, etc.
      return res.status(status).json({ error: "Invalid request body" });
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}

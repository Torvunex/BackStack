import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import type { Db } from "./db/index.js";
import { authRouter } from "./auth/routes.js";
import { progressRouter } from "./progress/routes.js";

export interface AppDeps {
  pingDb: () => Promise<string>;
  webOrigin?: string;
  db?: Db;
  loginLimit?: number;
  /** Sign-ups allowed per IP per hour. */
  registerLimit?: number;
  /** Number of reverse-proxy hops to trust for the client IP (0 = none). */
  trustProxy?: number;
}

export function createApp(deps: AppDeps) {
  const app = express();
  if (deps.trustProxy) app.set("trust proxy", deps.trustProxy);
  app.use(helmet());
  app.use(cors({ origin: deps.webOrigin ?? "http://localhost:3000", credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/v1/health", async (_req, res) => {
    try {
      const dbTime = await deps.pingDb();
      res.status(200).json({ status: "ok", service: "backstack-api", db: "connected", dbTime });
    } catch {
      res.status(500).json({ status: "error", db: "disconnected" });
    }
  });

  if (deps.db) {
    app.use("/api/v1/auth", authRouter(deps.db, { secure: process.env.NODE_ENV === "production", loginLimit: deps.loginLimit ?? 10, registerLimit: deps.registerLimit ?? 10 }));
    app.use("/api/v1/progress", progressRouter(deps.db));
  }

  return app;
}

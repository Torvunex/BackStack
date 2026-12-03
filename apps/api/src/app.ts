import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

export interface AppDeps {
  pingDb: () => Promise<string>;
  webOrigin?: string;
}

export function createApp(deps: AppDeps) {
  const app = express();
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

  return app;
}

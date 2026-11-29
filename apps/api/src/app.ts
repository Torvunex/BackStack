import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { checkDbHealth } from "./db";

export const app = express();

// 1. Security HTTP headers
app.use(helmet());

// 2. Allow only your Next.js origin + allow HttpOnly cookies later
app.use(
    cors({
        origin: env.WEB_ORIGIN,
        credentials: true,
    })
);

// 3. Parse cookies & prevent giant JSON payload attacks
app.use(cookieParser());
app.use(express.json({ limit: "100kb" }));

// 4. Health check verifying Express + PostgreSQL live connection
app.get("/api/v1/health", async (_req, res) => {
    try {
        const dbTime = await checkDbHealth();
        res.status(200).json({
            status: "ok",
            service: "backstack-api",
            db: "connected",
            dbTime,
        });
    } catch (err) {
        console.error("Database health check failed:", err);
        res.status(500).json({
            status: "error",
            db: "disconnected",
        });
    }
});
import type { NextFunction, Request, Response } from "express";
import type { Db } from "../db/index.js";
import { userForToken, type PublicUser } from "./service.js";

export const COOKIE = "bs_session";

declare module "express-serve-static-core" {
  interface Request {
    user?: PublicUser;
  }
}

export const requireUser = (db: Db) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.cookies?.[COOKIE];
    const user = typeof token === "string" ? await userForToken(db, token) : null;
    if (!user) return res.status(401).json({ error: "Not authenticated" });
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
};

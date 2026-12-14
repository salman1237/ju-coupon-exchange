import type { Request, Response, NextFunction } from "express";
import { ADMIN_COOKIE_NAME, verifyAdminToken } from "../lib/jwt.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      adminId?: string;
      adminEmail?: string;
    }
  }
}

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[ADMIN_COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: { message: "Not authenticated" } });
    return;
  }

  try {
    const payload = verifyAdminToken(token);
    req.adminId = payload.adminId;
    req.adminEmail = payload.email;
    next();
  } catch {
    res.status(401).json({ error: { message: "Not authenticated" } });
  }
}

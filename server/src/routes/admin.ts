import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { ADMIN_COOKIE_NAME, adminCookieOptions, signAdminToken } from "../lib/jwt.js";
import { adminAuth } from "../middleware/adminAuth.js";
import { logAdminAction } from "../services/auditLog.js";

export const adminRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: "Too many login attempts, try again later" } },
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

adminRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const { email, password } = parsed.data;
    const admin = await prisma.adminUser.findUnique({ where: { email } });
    const invalidCreds = { error: { message: "Invalid email or password" } };

    if (!admin) {
      res.status(401).json(invalidCreds);
      return;
    }

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      res.status(401).json(invalidCreds);
      return;
    }

    const token = signAdminToken({ adminId: admin.id, email: admin.email });
    res.cookie(ADMIN_COOKIE_NAME, token, adminCookieOptions());
    await logAdminAction(admin.id, "login", "AdminUser", admin.id);
    res.json({ email: admin.email });
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/logout", (_req, res) => {
  res.clearCookie(ADMIN_COOKIE_NAME, adminCookieOptions());
  res.json({ ok: true });
});

adminRouter.get("/me", adminAuth, (req, res) => {
  res.json({ email: req.adminEmail });
});

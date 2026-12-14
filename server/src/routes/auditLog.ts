import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { adminAuth } from "../middleware/adminAuth.js";

export const auditLogRouter = Router();

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

auditLogRouter.use(adminAuth);

auditLogRouter.get("/", async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid query" } });
      return;
    }

    const { limit, offset } = parsed.data;
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
      include: { admin: { select: { email: true } } },
    });

    res.json(
      logs.map((l) => ({
        id: l.id,
        adminEmail: l.admin.email,
        action: l.action,
        entity: l.entity,
        entityId: l.entityId,
        detail: l.detail,
        createdAt: l.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
});

import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { adminAuth } from "../middleware/adminAuth.js";
import { logAdminAction } from "../services/auditLog.js";

export const hallsAdminRouter = Router();
export const hallsPublicRouter = Router();

const createHallSchema = z.object({
  nameEn: z.string().min(1),
  nameBn: z.string().optional(),
  gender: z.enum(["male", "female"]),
});

const updateHallSchema = z.object({
  nameEn: z.string().min(1).optional(),
  nameBn: z.string().nullable().optional(),
  gender: z.enum(["male", "female"]).optional(),
  enabled: z.boolean().optional(),
});

hallsAdminRouter.use(adminAuth);

hallsAdminRouter.get("/", async (_req, res, next) => {
  try {
    const halls = await prisma.hall.findMany({ orderBy: { nameEn: "asc" } });
    res.json(halls);
  } catch (err) {
    next(err);
  }
});

hallsAdminRouter.post("/", async (req, res, next) => {
  try {
    const parsed = createHallSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const hall = await prisma.hall.create({ data: parsed.data });
    await logAdminAction(req.adminId!, "create", "Hall", hall.id, hall.nameEn);
    res.status(201).json(hall);
  } catch (err) {
    next(err);
  }
});

hallsAdminRouter.patch("/:id", async (req, res, next) => {
  try {
    const parsed = updateHallSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const hall = await prisma.hall.update({ where: { id: req.params.id }, data: parsed.data });
    await logAdminAction(req.adminId!, "update", "Hall", hall.id, JSON.stringify(parsed.data));
    res.json(hall);
  } catch (err) {
    next(err);
  }
});

const publicQuerySchema = z.object({
  gender: z.enum(["male", "female"]).optional(),
});

hallsPublicRouter.get("/", async (req, res, next) => {
  try {
    const parsed = publicQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid query" } });
      return;
    }

    const halls = await prisma.hall.findMany({
      where: { enabled: true, ...(parsed.data.gender ? { gender: parsed.data.gender } : {}) },
      orderBy: { nameEn: "asc" },
      select: { id: true, nameEn: true, nameBn: true, gender: true },
    });
    res.json(halls);
  } catch (err) {
    next(err);
  }
});

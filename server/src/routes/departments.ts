import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { adminAuth } from "../middleware/adminAuth.js";
import { logAdminAction } from "../services/auditLog.js";

export const departmentsAdminRouter = Router();
export const departmentsPublicRouter = Router();

const createDepartmentSchema = z.object({
  nameEn: z.string().min(1),
  nameBn: z.string().optional(),
});

const updateDepartmentSchema = z.object({
  nameEn: z.string().min(1).optional(),
  nameBn: z.string().nullable().optional(),
  enabled: z.boolean().optional(),
});

departmentsAdminRouter.use(adminAuth);

departmentsAdminRouter.get("/", async (_req, res, next) => {
  try {
    const departments = await prisma.department.findMany({ orderBy: { nameEn: "asc" } });
    res.json(departments);
  } catch (err) {
    next(err);
  }
});

departmentsAdminRouter.post("/", async (req, res, next) => {
  try {
    const parsed = createDepartmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const department = await prisma.department.create({ data: parsed.data });
    await logAdminAction(req.adminId!, "create", "Department", department.id, department.nameEn);
    res.status(201).json(department);
  } catch (err) {
    next(err);
  }
});

departmentsAdminRouter.patch("/:id", async (req, res, next) => {
  try {
    const parsed = updateDepartmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const department = await prisma.department.update({ where: { id: req.params.id }, data: parsed.data });
    await logAdminAction(req.adminId!, "update", "Department", department.id, JSON.stringify(parsed.data));
    res.json(department);
  } catch (err) {
    next(err);
  }
});

departmentsPublicRouter.get("/", async (_req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      where: { enabled: true },
      orderBy: { nameEn: "asc" },
      select: { id: true, nameEn: true, nameBn: true },
    });
    res.json(departments);
  } catch (err) {
    next(err);
  }
});

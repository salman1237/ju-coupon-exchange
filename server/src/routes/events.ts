import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { adminAuth } from "../middleware/adminAuth.js";
import { logAdminAction } from "../services/auditLog.js";

export const eventsAdminRouter = Router();
export const eventsPublicRouter = Router();

const createEventSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  feastDate: z.coerce.date().optional(),
  status: z.enum(["draft", "active", "closed"]).optional(),
});

const updateEventSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  feastDate: z.coerce.date().nullable().optional(),
  status: z.enum(["draft", "active", "closed"]).optional(),
});

eventsAdminRouter.use(adminAuth);

eventsAdminRouter.get("/", async (_req, res, next) => {
  try {
    const events = await prisma.event.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { entries: true } } },
    });
    res.json(
      events.map((e) => ({
        id: e.id,
        name: e.name,
        description: e.description,
        feastDate: e.feastDate,
        status: e.status,
        createdAt: e.createdAt,
        entryCount: e._count.entries,
      }))
    );
  } catch (err) {
    next(err);
  }
});

eventsAdminRouter.post("/", async (req, res, next) => {
  try {
    const parsed = createEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const event = await prisma.event.create({ data: parsed.data });
    await logAdminAction(req.adminId!, "create", "Event", event.id, event.name);
    res.status(201).json(event);
  } catch (err) {
    next(err);
  }
});

eventsAdminRouter.patch("/:id", async (req, res, next) => {
  try {
    const parsed = updateEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid input", fields: parsed.error.flatten().fieldErrors } });
      return;
    }

    const event = await prisma.event.update({ where: { id: req.params.id }, data: parsed.data });
    await logAdminAction(req.adminId!, "update", "Event", event.id, JSON.stringify(parsed.data));
    res.json(event);
  } catch (err) {
    next(err);
  }
});

eventsPublicRouter.get("/", async (_req, res, next) => {
  try {
    const events = await prisma.event.findMany({
      where: { status: "active" },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, description: true, feastDate: true },
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
});

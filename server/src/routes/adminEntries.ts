import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { adminAuth } from "../middleware/adminAuth.js";
import { logAdminAction } from "../services/auditLog.js";
import type { Prisma } from "@prisma/client";

export const adminEntriesRouter = Router();
adminEntriesRouter.use(adminAuth);

const adminEntrySelect = {
  id: true,
  eventId: true,
  name: true,
  phone: true,
  batch: true,
  note: true,
  anyHall: true,
  status: true,
  createdAt: true,
  department: { select: { id: true, nameEn: true } },
  hasHall: { select: { id: true, nameEn: true } },
  wantedHalls: { select: { hall: { select: { id: true, nameEn: true } } } },
} satisfies Prisma.EntrySelect;

function toAdminDto(entry: Awaited<ReturnType<typeof findFiltered>>[number]) {
  return {
    id: entry.id,
    eventId: entry.eventId,
    name: entry.name,
    phone: entry.phone,
    batch: entry.batch,
    note: entry.note,
    anyHall: entry.anyHall,
    status: entry.status,
    createdAt: entry.createdAt,
    department: entry.department,
    hasHall: entry.hasHall,
    wantedHalls: entry.wantedHalls.map((w) => w.hall),
  };
}

const filterQuerySchema = z.object({
  eventId: z.string().optional(),
  hallId: z.string().optional(),
  departmentId: z.string().optional(),
  status: z.enum(["open", "sold", "hidden"]).optional(),
  q: z.string().optional(),
  limit: z.coerce.number().int().positive().max(500).optional().default(100),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

type EntryFilters = {
  eventId?: string;
  hallId?: string;
  departmentId?: string;
  status?: "open" | "sold" | "hidden";
  q?: string;
};

function buildWhere(filters: EntryFilters): Prisma.EntryWhereInput {
  return {
    ...(filters.eventId ? { eventId: filters.eventId } : {}),
    ...(filters.hallId ? { hasHallId: filters.hallId } : {}),
    ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { phone: { contains: filters.q } },
            { batch: { contains: filters.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

async function findFiltered(filters: z.infer<typeof filterQuerySchema>) {
  return prisma.entry.findMany({
    where: buildWhere(filters),
    orderBy: { createdAt: "desc" },
    take: filters.limit,
    skip: filters.offset,
    select: adminEntrySelect,
  });
}

adminEntriesRouter.get("/", async (req, res, next) => {
  try {
    const parsed = filterQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid query" } });
      return;
    }
    const [entries, total] = await Promise.all([
      findFiltered(parsed.data),
      prisma.entry.count({ where: buildWhere(parsed.data) }),
    ]);
    res.json({ entries: entries.map(toAdminDto), total });
  } catch (err) {
    next(err);
  }
});

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

const exportFilterSchema = filterQuerySchema.omit({ limit: true, offset: true });

adminEntriesRouter.get("/export.csv", async (req, res, next) => {
  try {
    const parsed = exportFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: { message: "Invalid query" } });
      return;
    }
    const entries = await prisma.entry.findMany({
      where: buildWhere(parsed.data),
      orderBy: { createdAt: "desc" },
      select: adminEntrySelect,
    });

    const header = ["name", "phone", "batch", "department", "hasHall", "wantedHalls", "status", "createdAt"];
    const rows = entries.map((e) =>
      [
        e.name,
        e.phone,
        e.batch,
        e.department.nameEn,
        e.hasHall.nameEn,
        e.anyHall ? "Any hall" : e.wantedHalls.map((w) => w.hall.nameEn).join("; "),
        e.status,
        e.createdAt.toISOString(),
      ]
        .map((v) => csvEscape(String(v)))
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="entries.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

adminEntriesRouter.post("/:id/hide", async (req, res, next) => {
  try {
    const entry = await prisma.entry.update({ where: { id: req.params.id }, data: { status: "hidden" } });
    await logAdminAction(req.adminId!, "hide", "Entry", entry.id);
    res.json({ id: entry.id, status: entry.status });
  } catch (err) {
    next(err);
  }
});

adminEntriesRouter.post("/:id/mark-sold", async (req, res, next) => {
  try {
    const entry = await prisma.entry.update({ where: { id: req.params.id }, data: { status: "sold" } });
    await logAdminAction(req.adminId!, "mark-sold", "Entry", entry.id);
    res.json({ id: entry.id, status: entry.status });
  } catch (err) {
    next(err);
  }
});

adminEntriesRouter.delete("/:id", async (req, res, next) => {
  try {
    await prisma.entry.delete({ where: { id: req.params.id } });
    await logAdminAction(req.adminId!, "delete", "Entry", req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

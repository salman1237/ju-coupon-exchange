import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { adminAuth } from "../middleware/adminAuth.js";

export const adminDashboardRouter = Router();
adminDashboardRouter.use(adminAuth);

// eventId is optional: if omitted, we default to the most recently created event
// (active events are created most often and this keeps the dashboard useful even
// before an admin has picked one explicitly). See DECISIONS.md.
adminDashboardRouter.get("/", async (req, res, next) => {
  try {
    const eventIdParam = typeof req.query.eventId === "string" ? req.query.eventId : undefined;

    const event = eventIdParam
      ? await prisma.event.findUnique({ where: { id: eventIdParam } })
      : await prisma.event.findFirst({ orderBy: { createdAt: "desc" } });

    if (!event) {
      res.json({
        eventId: null,
        totals: { total: 0, open: 0, sold: 0 },
        entriesPerHall: [],
        mostWantedHalls: [],
        recentActivity: [],
      });
      return;
    }

    const [total, open, sold, perHallGroups, wantedGroups, anyHallCount, recentActivity] = await Promise.all([
      prisma.entry.count({ where: { eventId: event.id } }),
      prisma.entry.count({ where: { eventId: event.id, status: "open" } }),
      prisma.entry.count({ where: { eventId: event.id, status: "sold" } }),
      prisma.entry.groupBy({
        by: ["hasHallId"],
        where: { eventId: event.id },
        _count: { _all: true },
      }),
      prisma.entryWantedHall.groupBy({
        by: ["hallId"],
        where: { entry: { eventId: event.id } },
        _count: { _all: true },
      }),
      prisma.entry.count({ where: { eventId: event.id, anyHall: true } }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { admin: { select: { email: true } } },
      }),
    ]);

    const hallIds = [...new Set([...perHallGroups.map((g) => g.hasHallId), ...wantedGroups.map((g) => g.hallId)])];
    const halls = await prisma.hall.findMany({ where: { id: { in: hallIds } } });
    const hallById = new Map(halls.map((h) => [h.id, h]));

    const entriesPerHall = perHallGroups
      .map((g) => ({
        hallId: g.hasHallId,
        nameEn: hallById.get(g.hasHallId)?.nameEn ?? "Unknown hall",
        count: g._count._all,
      }))
      .sort((a, b) => b.count - a.count);

    const mostWantedHalls = wantedGroups
      .map((g) => ({
        hallId: g.hallId,
        nameEn: hallById.get(g.hallId)?.nameEn ?? "Unknown hall",
        count: g._count._all,
      }))
      .sort((a, b) => b.count - a.count);

    res.json({
      eventId: event.id,
      eventName: event.name,
      totals: { total, open, sold },
      entriesPerHall,
      mostWantedHalls,
      anyHallCount,
      recentActivity: recentActivity.map((a) => ({
        id: a.id,
        adminEmail: a.admin.email,
        action: a.action,
        entity: a.entity,
        entityId: a.entityId,
        detail: a.detail,
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createTestAdminSession, deleteTestAdmin } from "../test-utils/auth.js";

const app = createApp();
const ADMIN_EMAIL = "dashboard-admin@test.local";

let cookie: string;
let eventId: string;
let hallAId: string;
let hallBId: string;
let departmentId: string;
const entryIds: string[] = [];

beforeAll(async () => {
  ({ cookie } = await createTestAdminSession(app, ADMIN_EMAIL));

  const event = await prisma.event.create({
    data: { name: "Dashboard Test Event", status: "active" },
  });
  eventId = event.id;

  const hallA = await prisma.hall.create({ data: { nameEn: "Dashboard Hall A", gender: "male" } });
  const hallB = await prisma.hall.create({ data: { nameEn: "Dashboard Hall B", gender: "male" } });
  hallAId = hallA.id;
  hallBId = hallB.id;

  const department = await prisma.department.create({ data: { nameEn: "Dashboard Dept" } });
  departmentId = department.id;

  // 3 entries hasHall=A (2 open, 1 sold), 1 entry hasHall=B (open).
  // Wanted halls: 2 entries want B, 1 entry wants A+B, 1 is anyHall.
  const e1 = await prisma.entry.create({
    data: {
      eventId,
      name: "S1",
      phone: "01711111111",
      batch: "2018",
      departmentId,
      hasHallId: hallAId,
      status: "open",
      pinHash: "x",
      manageToken: "tok-dash-1",
      wantedHalls: { create: [{ hallId: hallBId }] },
    },
  });
  const e2 = await prisma.entry.create({
    data: {
      eventId,
      name: "S2",
      phone: "01711111112",
      batch: "2018",
      departmentId,
      hasHallId: hallAId,
      status: "open",
      pinHash: "x",
      manageToken: "tok-dash-2",
      wantedHalls: { create: [{ hallId: hallAId }, { hallId: hallBId }] },
    },
  });
  const e3 = await prisma.entry.create({
    data: {
      eventId,
      name: "S3",
      phone: "01711111113",
      batch: "2019",
      departmentId,
      hasHallId: hallAId,
      status: "sold",
      pinHash: "x",
      manageToken: "tok-dash-3",
      anyHall: true,
    },
  });
  const e4 = await prisma.entry.create({
    data: {
      eventId,
      name: "S4",
      phone: "01711111114",
      batch: "2019",
      departmentId,
      hasHallId: hallBId,
      status: "open",
      pinHash: "x",
      manageToken: "tok-dash-4",
      anyHall: true,
    },
  });
  entryIds.push(e1.id, e2.id, e3.id, e4.id);
});

afterAll(async () => {
  await prisma.entryWantedHall.deleteMany({ where: { entryId: { in: entryIds } } });
  await prisma.entry.deleteMany({ where: { id: { in: entryIds } } });
  await prisma.department.delete({ where: { id: departmentId } });
  await prisma.hall.deleteMany({ where: { id: { in: [hallAId, hallBId] } } });
  await prisma.event.delete({ where: { id: eventId } });
  await deleteTestAdmin(ADMIN_EMAIL);
});

describe("GET /api/admin/dashboard", () => {
  it("rejects without admin auth", async () => {
    const res = await request(app).get(`/api/admin/dashboard?eventId=${eventId}`);
    expect(res.status).toBe(401);
  });

  it("computes totals, entries-per-hall, and most-wanted halls correctly", async () => {
    const res = await request(app).get(`/api/admin/dashboard?eventId=${eventId}`).set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ total: 4, open: 3, sold: 1 });

    const perHall = Object.fromEntries(res.body.entriesPerHall.map((h: { nameEn: string; count: number }) => [h.nameEn, h.count]));
    expect(perHall["Dashboard Hall A"]).toBe(3);
    expect(perHall["Dashboard Hall B"]).toBe(1);

    const wanted = Object.fromEntries(res.body.mostWantedHalls.map((h: { nameEn: string; count: number }) => [h.nameEn, h.count]));
    expect(wanted["Dashboard Hall B"]).toBe(2); // e1 + e2
    expect(wanted["Dashboard Hall A"]).toBe(1); // e2 only
    expect(res.body.anyHallCount).toBe(2); // e3 + e4

    expect(Array.isArray(res.body.recentActivity)).toBe(true);
  });
});

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createTestAdminSession, deleteTestAdmin } from "../test-utils/auth.js";

const app = createApp();
const ADMIN_EMAIL = "export-admin@test.local";

let cookie: string;
let eventId: string;
let hallId: string;
let departmentId: string;
let openEntryId: string;
let soldEntryId: string;

beforeAll(async () => {
  ({ cookie } = await createTestAdminSession(app, ADMIN_EMAIL));

  const event = await prisma.event.create({ data: { name: "Export Test Event", status: "active" } });
  eventId = event.id;
  const hall = await prisma.hall.create({ data: { nameEn: "Export Hall", gender: "female" } });
  hallId = hall.id;
  const department = await prisma.department.create({ data: { nameEn: "Export Dept" } });
  departmentId = department.id;

  const open = await prisma.entry.create({
    data: {
      eventId,
      name: "Open Student",
      phone: "01811111111",
      batch: "2020",
      departmentId,
      hasHallId: hallId,
      status: "open",
      anyHall: true,
      pinHash: "x",
      manageToken: "tok-export-1",
    },
  });
  const sold = await prisma.entry.create({
    data: {
      eventId,
      name: "Sold Student",
      phone: "01811111112",
      batch: "2020",
      departmentId,
      hasHallId: hallId,
      status: "sold",
      anyHall: true,
      pinHash: "x",
      manageToken: "tok-export-2",
    },
  });
  openEntryId = open.id;
  soldEntryId = sold.id;
});

afterAll(async () => {
  await prisma.entry.deleteMany({ where: { eventId } });
  await prisma.department.delete({ where: { id: departmentId } });
  await prisma.hall.delete({ where: { id: hallId } });
  await prisma.event.delete({ where: { id: eventId } });
  await deleteTestAdmin(ADMIN_EMAIL);
});

describe("GET /api/admin/entries", () => {
  it("rejects without admin auth", async () => {
    const res = await request(app).get("/api/admin/entries");
    expect(res.status).toBe(401);
  });

  it("lists all statuses and filters by eventId/status", async () => {
    const all = await request(app).get(`/api/admin/entries?eventId=${eventId}`).set("Cookie", cookie);
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);

    const openOnly = await request(app)
      .get(`/api/admin/entries?eventId=${eventId}&status=open`)
      .set("Cookie", cookie);
    expect(openOnly.body.total).toBe(1);
    expect(openOnly.body.entries[0].id).toBe(openEntryId);
    expect(openOnly.body.entries[0].phone).toBe("01811111111");
    expect(openOnly.body.entries[0]).not.toHaveProperty("pinHash");
    expect(openOnly.body.entries[0]).not.toHaveProperty("manageToken");
  });
});

describe("GET /api/admin/entries/export.csv", () => {
  it("exports a valid CSV with header and correct row count", async () => {
    const res = await request(app).get(`/api/admin/entries/export.csv?eventId=${eventId}`).set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/csv/);
    const lines = res.text.trim().split("\n");
    expect(lines[0]).toBe("name,phone,batch,department,hasHall,wantedHalls,status,createdAt");
    expect(lines.length).toBe(3); // header + 2 entries
    expect(res.text).toContain("Open Student");
    expect(res.text).toContain("Sold Student");
  });
});

describe("admin entry actions", () => {
  it("hides, marks sold, and deletes an entry", async () => {
    const hideRes = await request(app).post(`/api/admin/entries/${openEntryId}/hide`).set("Cookie", cookie);
    expect(hideRes.status).toBe(200);
    expect(hideRes.body.status).toBe("hidden");

    const soldRes = await request(app).post(`/api/admin/entries/${openEntryId}/mark-sold`).set("Cookie", cookie);
    expect(soldRes.status).toBe(200);
    expect(soldRes.body.status).toBe("sold");

    const delRes = await request(app).delete(`/api/admin/entries/${soldEntryId}`).set("Cookie", cookie);
    expect(delRes.status).toBe(204);
    const found = await prisma.entry.findUnique({ where: { id: soldEntryId } });
    expect(found).toBeNull();
  });

  it("rejects admin actions without auth", async () => {
    const res = await request(app).post(`/api/admin/entries/${openEntryId}/mark-sold`);
    expect(res.status).toBe(401);
  });
});

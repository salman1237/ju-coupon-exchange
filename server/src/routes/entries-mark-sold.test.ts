import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("entries-mark-sold", () => {
  const app = createApp();
  let activeEventId: string;
  let closedEventId: string;
  let hallId: string;
  let departmentId: string;
  const createdEntryIds: string[] = [];

  async function makeEntry(eventId: string, phone: string, pin = "1234") {
    const pinHash = await bcrypt.hash(pin, 10);
    const entry = await prisma.entry.create({
      data: {
        eventId,
        name: "Test",
        phone,
        batch: "47",
        departmentId,
        hasHallId: hallId,
        anyHall: true,
        pinHash,
        manageToken: `token-${phone}-${Math.random().toString(36).slice(2)}`,
      },
    });
    createdEntryIds.push(entry.id);
    return entry;
  }

  beforeAll(async () => {
    const [active, closed, hall, dept] = await Promise.all([
      prisma.event.create({ data: { name: "Mark Sold Test Active", status: "active" } }),
      prisma.event.create({ data: { name: "Mark Sold Test Closed", status: "closed" } }),
      prisma.hall.create({ data: { nameEn: "Mark Sold Test Hall", gender: "male" } }),
      prisma.department.create({ data: { nameEn: "Mark Sold Test Department" } }),
    ]);
    activeEventId = active.id;
    closedEventId = closed.id;
    hallId = hall.id;
    departmentId = dept.id;
  });

  afterAll(async () => {
    await prisma.entryWantedHall.deleteMany({ where: { entryId: { in: createdEntryIds } } });
    await prisma.entry.deleteMany({ where: { id: { in: createdEntryIds } } });
    await prisma.event.deleteMany({ where: { id: { in: [activeEventId, closedEventId] } } });
    await prisma.hall.deleteMany({ where: { id: hallId } });
    await prisma.department.deleteMany({ where: { id: departmentId } });
    await prisma.$disconnect();
  });

  it("marks sold via manageToken", async () => {
    const entry = await makeEntry(activeEventId, "01711111111");
    const res = await request(app).post(`/api/entries/${entry.id}/mark-sold`).send({ manageToken: entry.manageToken });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("sold");
  });

  it("marks sold via phone+pin", async () => {
    const entry = await makeEntry(activeEventId, "01711111112", "5678");
    const res = await request(app).post(`/api/entries/${entry.id}/mark-sold`).send({ phone: "01711111112", pin: "5678" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("sold");
  });

  it("rejects wrong pin/token", async () => {
    const entry = await makeEntry(activeEventId, "01711111113", "1111");
    const res = await request(app).post(`/api/entries/${entry.id}/mark-sold`).send({ phone: "01711111113", pin: "0000" });
    expect(res.status).toBe(403);
  });

  it("rejects mark-sold on a closed event", async () => {
    const entry = await makeEntry(closedEventId, "01711111114");
    const res = await request(app).post(`/api/entries/${entry.id}/mark-sold`).send({ manageToken: entry.manageToken });
    expect(res.status).toBe(409);
  });
});

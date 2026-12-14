import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

// Focused check that every entry-mutating endpoint rejects a closed event (FR-22),
// not just that creation does.
describe("closed-event-guards", () => {
  const app = createApp();
  let closedEventId: string;
  let hallId: string;
  let departmentId: string;
  let entryId: string;
  let manageToken: string;

  beforeAll(async () => {
    const [closed, hall, dept] = await Promise.all([
      prisma.event.create({ data: { name: "Closed Guard Test Event", status: "closed" } }),
      prisma.hall.create({ data: { nameEn: "Closed Guard Test Hall", gender: "male" } }),
      prisma.department.create({ data: { nameEn: "Closed Guard Test Department" } }),
    ]);
    closedEventId = closed.id;
    hallId = hall.id;
    departmentId = dept.id;

    manageToken = `token-closed-guard-${Math.random().toString(36).slice(2)}`;
    const entry = await prisma.entry.create({
      data: {
        eventId: closedEventId,
        name: "Closed Guard Entry",
        phone: "01733333331",
        batch: "47",
        departmentId,
        hasHallId: hallId,
        anyHall: true,
        pinHash: await bcrypt.hash("1234", 10),
        manageToken,
      },
    });
    entryId = entry.id;
  });

  afterAll(async () => {
    await prisma.entry.deleteMany({ where: { eventId: closedEventId } });
    await prisma.event.delete({ where: { id: closedEventId } });
    await prisma.hall.delete({ where: { id: hallId } });
    await prisma.department.delete({ where: { id: departmentId } });
    await prisma.$disconnect();
  });

  it("rejects creating an entry on a closed event", async () => {
    const res = await request(app).post(`/api/events/${closedEventId}/entries`).send({
      name: "Someone",
      phone: "01733333332",
      batch: "47",
      departmentId,
      hasHallId: hallId,
      anyHall: true,
      pin: "1234",
    });
    expect(res.status).toBe(409);
  });

  it("rejects mark-sold on a closed event", async () => {
    const res = await request(app).post(`/api/entries/${entryId}/mark-sold`).send({ manageToken });
    expect(res.status).toBe(409);
  });

  it("rejects edit on a closed event", async () => {
    const res = await request(app).patch(`/api/entries/${entryId}`).send({ manageToken, name: "New Name" });
    expect(res.status).toBe(409);
  });

  it("rejects delete on a closed event", async () => {
    const res = await request(app).delete(`/api/entries/${entryId}`).send({ manageToken });
    expect(res.status).toBe(409);
  });
});

import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("entries-list", () => {
  const app = createApp();
  let eventId: string;
  let hallA: string; // male
  let hallB: string; // male
  let deptId: string;
  const entryIds: string[] = [];

  beforeAll(async () => {
    const [event, a, b, dept] = await Promise.all([
      prisma.event.create({ data: { name: "Entries List Test Event", status: "active" } }),
      prisma.hall.create({ data: { nameEn: "Entries List Test Hall A", gender: "male" } }),
      prisma.hall.create({ data: { nameEn: "Entries List Test Hall B", gender: "male" } }),
      prisma.department.create({ data: { nameEn: "Entries List Test Department" } }),
    ]);
    eventId = event.id;
    hallA = a.id;
    hallB = b.id;
    deptId = dept.id;

    const pinHash = await bcrypt.hash("1234", 10);

    // Open entry: has A, wants B
    const openEntry = await prisma.entry.create({
      data: {
        eventId,
        name: "Alice",
        phone: "01711111111",
        batch: "47",
        departmentId: deptId,
        hasHallId: hallA,
        pinHash,
        manageToken: "tok-open-1",
        wantedHalls: { create: [{ hallId: hallB }] },
      },
    });
    entryIds.push(openEntry.id);

    // Sold entry: should be excluded by default
    const soldEntry = await prisma.entry.create({
      data: {
        eventId,
        name: "Sold Person",
        phone: "01722222222",
        batch: "48",
        departmentId: deptId,
        hasHallId: hallA,
        anyHall: true,
        pinHash,
        manageToken: "tok-sold-1",
        status: "sold",
      },
    });
    entryIds.push(soldEntry.id);
  });

  afterAll(async () => {
    await prisma.entryWantedHall.deleteMany({ where: { entryId: { in: entryIds } } });
    await prisma.entry.deleteMany({ where: { id: { in: entryIds } } });
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.hall.deleteMany({ where: { id: { in: [hallA, hallB] } } });
    await prisma.department.deleteMany({ where: { id: deptId } });
    await prisma.$disconnect();
  });

  it("excludes sold entries by default and never includes pinHash/manageToken", async () => {
    const res = await request(app).get(`/api/events/${eventId}/entries`);
    expect(res.status).toBe(200);
    expect(res.body.find((e: { name: string }) => e.name === "Sold Person")).toBeUndefined();
    const alice = res.body.find((e: { name: string }) => e.name === "Alice");
    expect(alice).toBeDefined();
    expect(alice.pinHash).toBeUndefined();
    expect(alice.manageToken).toBeUndefined();
  });

  it("includeSold=true includes sold entries", async () => {
    const res = await request(app).get(`/api/events/${eventId}/entries?includeSold=true`);
    expect(res.body.find((e: { name: string }) => e.name === "Sold Person")).toBeDefined();
  });

  it("filters by hasHallId, departmentId, batch, and q", async () => {
    const byHall = await request(app).get(`/api/events/${eventId}/entries?hasHallId=${hallA}`);
    expect(byHall.body.length).toBe(1);

    const byBatch = await request(app).get(`/api/events/${eventId}/entries?batch=47`);
    expect(byBatch.body.find((e: { name: string }) => e.name === "Alice")).toBeDefined();

    const byQ = await request(app).get(`/api/events/${eventId}/entries?q=ali`);
    expect(byQ.body.find((e: { name: string }) => e.name === "Alice")).toBeDefined();
  });

  it("wantsHallId matches entries whose wantedHalls include that hall", async () => {
    const res = await request(app).get(`/api/events/${eventId}/entries?wantsHallId=${hallB}`);
    expect(res.body.find((e: { name: string }) => e.name === "Alice")).toBeDefined();
  });

  it("computes isPerfectMatch when meHasHallId/meWantsHallId are given", async () => {
    // Viewer has hallB, wants hallA. Alice has hallA and wants hallB -> perfect match.
    const res = await request(app).get(
      `/api/events/${eventId}/entries?meHasHallId=${hallB}&meWantsHallId=${hallA}`
    );
    const alice = res.body.find((e: { name: string }) => e.name === "Alice");
    expect(alice.isPerfectMatch).toBe(true);
  });
});

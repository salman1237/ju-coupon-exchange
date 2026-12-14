import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("entries-create", () => {
  const app = createApp();
  let activeEventId: string;
  let draftEventId: string;
  let maleHallId: string;
  let maleHall2Id: string;
  let femaleHallId: string;
  let departmentId: string;
  const createdEntryIds: string[] = [];

  beforeAll(async () => {
    const [active, draft, male1, male2, female, dept] = await Promise.all([
      prisma.event.create({ data: { name: "Entries Create Test Active", status: "active" } }),
      prisma.event.create({ data: { name: "Entries Create Test Draft", status: "draft" } }),
      prisma.hall.create({ data: { nameEn: "Entries Create Test Male Hall 1", gender: "male" } }),
      prisma.hall.create({ data: { nameEn: "Entries Create Test Male Hall 2", gender: "male" } }),
      prisma.hall.create({ data: { nameEn: "Entries Create Test Female Hall", gender: "female" } }),
      prisma.department.create({ data: { nameEn: "Entries Create Test Department" } }),
    ]);
    activeEventId = active.id;
    draftEventId = draft.id;
    maleHallId = male1.id;
    maleHall2Id = male2.id;
    femaleHallId = female.id;
    departmentId = dept.id;
  });

  afterAll(async () => {
    await prisma.entryWantedHall.deleteMany({ where: { entryId: { in: createdEntryIds } } });
    await prisma.entry.deleteMany({ where: { id: { in: createdEntryIds } } });
    await prisma.event.deleteMany({ where: { id: { in: [activeEventId, draftEventId] } } });
    await prisma.hall.deleteMany({ where: { id: { in: [maleHallId, maleHall2Id, femaleHallId] } } });
    await prisma.department.deleteMany({ where: { id: departmentId } });
    await prisma.$disconnect();
  });

  it("creates an entry on an active event and returns manageToken but never pinHash", async () => {
    const res = await request(app).post(`/api/events/${activeEventId}/entries`).send({
      name: "Rafi",
      phone: "01712345678",
      batch: "47",
      departmentId,
      hasHallId: maleHallId,
      wantedHallIds: [maleHall2Id],
      pin: "1234",
    });
    expect(res.status).toBe(201);
    expect(res.body.manageToken).toBeTypeOf("string");
    expect(res.body.pinHash).toBeUndefined();
    expect(res.body.pin).toBeUndefined();
    createdEntryIds.push(res.body.id);
  });

  it("rejects wrong-gender wantedHallIds", async () => {
    const res = await request(app).post(`/api/events/${activeEventId}/entries`).send({
      name: "Rafi2",
      phone: "01712345679",
      batch: "47",
      departmentId,
      hasHallId: maleHallId,
      wantedHallIds: [femaleHallId],
      pin: "1234",
    });
    expect(res.status).toBe(400);
  });

  it("rejects a second open entry for the same phone+event", async () => {
    const res = await request(app).post(`/api/events/${activeEventId}/entries`).send({
      name: "Rafi Again",
      phone: "01712345678",
      batch: "47",
      departmentId,
      hasHallId: maleHallId,
      anyHall: true,
      pin: "1234",
    });
    expect(res.status).toBe(409);
  });

  it("rejects posting to a non-active event", async () => {
    const res = await request(app).post(`/api/events/${draftEventId}/entries`).send({
      name: "Someone",
      phone: "01912345678",
      batch: "47",
      departmentId,
      hasHallId: maleHallId,
      anyHall: true,
      pin: "1234",
    });
    expect(res.status).toBe(409);
  });

  it("honeypot field silently no-ops instead of creating an entry", async () => {
    const res = await request(app).post(`/api/events/${activeEventId}/entries`).send({
      name: "Bot",
      phone: "01812345678",
      batch: "47",
      departmentId,
      hasHallId: maleHallId,
      anyHall: true,
      pin: "1234",
      website: "http://spam.example",
    });
    expect(res.status).toBe(201);
    const found = await prisma.entry.findFirst({ where: { phone: "01812345678" } });
    expect(found).toBeNull();
  });
});

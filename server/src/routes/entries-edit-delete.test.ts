import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("entries-edit-delete", () => {
  const app = createApp();
  let activeEventId: string;
  let closedEventId: string;
  let maleHallId: string;
  let femaleHallId: string;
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
        hasHallId: maleHallId,
        anyHall: true,
        pinHash,
        manageToken: `token-${phone}-${Math.random().toString(36).slice(2)}`,
      },
    });
    createdEntryIds.push(entry.id);
    return entry;
  }

  beforeAll(async () => {
    const [active, closed, maleHall, femaleHall, dept] = await Promise.all([
      prisma.event.create({ data: { name: "Edit Delete Test Active", status: "active" } }),
      prisma.event.create({ data: { name: "Edit Delete Test Closed", status: "closed" } }),
      prisma.hall.create({ data: { nameEn: "Edit Delete Test Male Hall", gender: "male" } }),
      prisma.hall.create({ data: { nameEn: "Edit Delete Test Female Hall", gender: "female" } }),
      prisma.department.create({ data: { nameEn: "Edit Delete Test Department" } }),
    ]);
    activeEventId = active.id;
    closedEventId = closed.id;
    maleHallId = maleHall.id;
    femaleHallId = femaleHall.id;
    departmentId = dept.id;
  });

  afterAll(async () => {
    await prisma.entryWantedHall.deleteMany({ where: { entryId: { in: createdEntryIds } } });
    await prisma.entry.deleteMany({ where: { id: { in: createdEntryIds } } });
    await prisma.event.deleteMany({ where: { id: { in: [activeEventId, closedEventId] } } });
    await prisma.hall.deleteMany({ where: { id: { in: [maleHallId, femaleHallId] } } });
    await prisma.department.deleteMany({ where: { id: departmentId } });
    await prisma.$disconnect();
  });

  it("edits an entry via manageToken", async () => {
    const entry = await makeEntry(activeEventId, "01722222221");
    const res = await request(app)
      .patch(`/api/entries/${entry.id}`)
      .send({ manageToken: entry.manageToken, name: "Updated Name", note: "updated note" });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe("Updated Name");
    expect(res.body.note).toBe("updated note");
  });

  it("rejects wanted-hall gender mismatch on edit", async () => {
    const entry = await makeEntry(activeEventId, "01722222222");
    const res = await request(app)
      .patch(`/api/entries/${entry.id}`)
      .send({ manageToken: entry.manageToken, anyHall: false, wantedHallIds: [femaleHallId] });
    expect(res.status).toBe(400);
  });

  it("rejects edit with wrong ownership proof", async () => {
    const entry = await makeEntry(activeEventId, "01722222223");
    const res = await request(app).patch(`/api/entries/${entry.id}`).send({ manageToken: "wrong-token", name: "X" });
    expect(res.status).toBe(403);
  });

  it("rejects edit on a closed event", async () => {
    const entry = await makeEntry(closedEventId, "01722222224");
    const res = await request(app).patch(`/api/entries/${entry.id}`).send({ manageToken: entry.manageToken, name: "X" });
    expect(res.status).toBe(409);
  });

  it("deletes an entry via manageToken", async () => {
    const entry = await makeEntry(activeEventId, "01722222225");
    const res = await request(app).delete(`/api/entries/${entry.id}`).send({ manageToken: entry.manageToken });
    expect(res.status).toBe(204);
    const found = await prisma.entry.findUnique({ where: { id: entry.id } });
    expect(found).toBeNull();
    createdEntryIds.splice(createdEntryIds.indexOf(entry.id), 1);
  });

  it("rejects delete with wrong ownership proof", async () => {
    const entry = await makeEntry(activeEventId, "01722222226");
    const res = await request(app).delete(`/api/entries/${entry.id}`).send({ phone: "01722222226", pin: "0000" });
    expect(res.status).toBe(403);
  });

  it("rejects delete on a closed event", async () => {
    const entry = await makeEntry(closedEventId, "01722222227");
    const res = await request(app).delete(`/api/entries/${entry.id}`).send({ manageToken: entry.manageToken });
    expect(res.status).toBe(409);
  });
});

import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

describe("entries-matches", () => {
  const app = createApp();
  let eventId: string;
  let hallA: string; // male
  let hallB: string; // male
  let hallC: string; // male
  let deptId: string;
  const entryIds: string[] = [];

  beforeAll(async () => {
    const [event, a, b, c, dept] = await Promise.all([
      prisma.event.create({ data: { name: "Entries Matches Test Event", status: "active" } }),
      prisma.hall.create({ data: { nameEn: "Entries Matches Test Hall A", gender: "male" } }),
      prisma.hall.create({ data: { nameEn: "Entries Matches Test Hall B", gender: "male" } }),
      prisma.hall.create({ data: { nameEn: "Entries Matches Test Hall C", gender: "male" } }),
      prisma.department.create({ data: { nameEn: "Entries Matches Test Department" } }),
    ]);
    eventId = event.id;
    hallA = a.id;
    hallB = b.id;
    hallC = c.id;
    deptId = dept.id;

    const pinHash = await bcrypt.hash("1234", 10);
    const base = {
      eventId,
      batch: "47",
      departmentId: deptId,
      pinHash,
    };

    // Me: has A, wants B.
    const me = await prisma.entry.create({
      data: { ...base, name: "Me", phone: "01711111101", manageToken: "tok-me", hasHallId: hallA, wantedHalls: { create: [{ hallId: hallB }] } },
    });
    entryIds.push(me.id);

    // Mutual match: has B, wants A.
    const mutual = await prisma.entry.create({
      data: { ...base, name: "Mutual", phone: "01711111102", manageToken: "tok-mutual", hasHallId: hallB, wantedHalls: { create: [{ hallId: hallA }] } },
    });
    entryIds.push(mutual.id);

    // One-sided: has B (what I want) but wants C, not A — not a mutual match.
    const oneSided = await prisma.entry.create({
      data: { ...base, name: "OneSided", phone: "01711111103", manageToken: "tok-onesided", hasHallId: hallB, wantedHalls: { create: [{ hallId: hallC }] } },
    });
    entryIds.push(oneSided.id);

    // Any-hall candidate: has B, accepts any hall in return -> matches me.
    const anyHallCandidate = await prisma.entry.create({
      data: { ...base, name: "AnyHallTaker", phone: "01711111104", manageToken: "tok-anyhall", hasHallId: hallB, anyHall: true },
    });
    entryIds.push(anyHallCandidate.id);

    // Wrong hall: has C, I never asked for C -> not a match even though they'd take A.
    const wrongHall = await prisma.entry.create({
      data: { ...base, name: "WrongHall", phone: "01711111105", manageToken: "tok-wronghall", hasHallId: hallC, wantedHalls: { create: [{ hallId: hallA }] } },
    });
    entryIds.push(wrongHall.id);

    // Sold entry that would otherwise match -> must be excluded.
    const sold = await prisma.entry.create({
      data: {
        ...base,
        name: "SoldMatch",
        phone: "01711111106",
        manageToken: "tok-sold",
        hasHallId: hallB,
        wantedHalls: { create: [{ hallId: hallA }] },
        status: "sold",
      },
    });
    entryIds.push(sold.id);
  });

  afterAll(async () => {
    await prisma.entryWantedHall.deleteMany({ where: { entryId: { in: entryIds } } });
    await prisma.entry.deleteMany({ where: { id: { in: entryIds } } });
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.hall.deleteMany({ where: { id: { in: [hallA, hallB, hallC] } } });
    await prisma.department.deleteMany({ where: { id: deptId } });
    await prisma.$disconnect();
  });

  it("returns only mutual, open matches", async () => {
    const me = await prisma.entry.findFirstOrThrow({ where: { eventId, name: "Me" } });
    const res = await request(app).get(`/api/entries/${me.id}/matches`);
    expect(res.status).toBe(200);
    const names = res.body.map((e: { name: string }) => e.name).sort();
    expect(names).toEqual(["AnyHallTaker", "Mutual"]);
  });

  it("includes anyHall entries of mine as candidates for anything they'd accept", async () => {
    const pinHash = await bcrypt.hash("1234", 10);
    const anyMe = await prisma.entry.create({
      data: {
        eventId,
        name: "AnyMe",
        phone: "01711111199",
        batch: "47",
        departmentId: deptId,
        pinHash,
        manageToken: "tok-anyme",
        hasHallId: hallC,
        anyHall: true,
      },
    });
    entryIds.push(anyMe.id);

    const res = await request(app).get(`/api/entries/${anyMe.id}/matches`);
    expect(res.status).toBe(200);
    // AnyMe has hallC and accepts anything back, so a match is any open entry
    // that either wants hallC (OneSided) or itself takes any hall (AnyHallTaker).
    const names = res.body.map((e: { name: string }) => e.name).sort();
    expect(names).toEqual(["AnyHallTaker", "OneSided"]);
  });

  it("404s for an unknown entry id", async () => {
    const res = await request(app).get("/api/entries/does-not-exist/matches");
    expect(res.status).toBe(404);
  });
});

import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createTestAdminSession, deleteTestAdmin } from "../test-utils/auth.js";

const TEST_EMAIL = "events-test@example.com";

describe("events", () => {
  const app = createApp();
  let cookie: string;
  const createdEventIds: string[] = [];

  beforeAll(async () => {
    const session = await createTestAdminSession(app, TEST_EMAIL);
    cookie = session.cookie;
  });

  afterAll(async () => {
    await prisma.event.deleteMany({ where: { id: { in: createdEventIds } } });
    await deleteTestAdmin(TEST_EMAIL);
    await prisma.$disconnect();
  });

  it("rejects unauthenticated access to admin events", async () => {
    const res = await request(app).get("/api/admin/events");
    expect(res.status).toBe(401);
  });

  it("creates an event as admin (defaults to draft)", async () => {
    const res = await request(app)
      .post("/api/admin/events")
      .set("Cookie", cookie)
      .send({ name: "Test Feast Event" });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe("draft");
    createdEventIds.push(res.body.id);
  });

  it("lists events as admin, including draft ones, with entry counts", async () => {
    const res = await request(app).get("/api/admin/events").set("Cookie", cookie);
    expect(res.status).toBe(200);
    const created = res.body.find((e: { id: string }) => e.id === createdEventIds[0]);
    expect(created).toBeDefined();
    expect(created.entryCount).toBe(0);
  });

  it("updates an event's status to active", async () => {
    const res = await request(app)
      .patch(`/api/admin/events/${createdEventIds[0]}`)
      .set("Cookie", cookie)
      .send({ status: "active" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("active");
  });

  it("public endpoint shows only active events", async () => {
    const res = await request(app).get("/api/events");
    expect(res.status).toBe(200);
    const found = res.body.find((e: { id: string }) => e.id === createdEventIds[0]);
    expect(found).toBeDefined();
    expect(found.status).toBeUndefined();

    await request(app).patch(`/api/admin/events/${createdEventIds[0]}`).set("Cookie", cookie).send({ status: "closed" });
    const res2 = await request(app).get("/api/events");
    expect(res2.body.find((e: { id: string }) => e.id === createdEventIds[0])).toBeUndefined();
  });
});

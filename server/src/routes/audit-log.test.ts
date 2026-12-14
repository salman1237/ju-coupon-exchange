import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createTestAdminSession, deleteTestAdmin } from "../test-utils/auth.js";

const TEST_EMAIL = "audit-log-test@example.com";

describe("audit log", () => {
  const app = createApp();
  let cookie: string;
  let eventId: string;

  beforeAll(async () => {
    const session = await createTestAdminSession(app, TEST_EMAIL);
    cookie = session.cookie;
  });

  afterAll(async () => {
    if (eventId) {
      await prisma.auditLog.deleteMany({ where: { entityId: eventId } });
      await prisma.event.delete({ where: { id: eventId } }).catch(() => {});
    }
    const admin = await prisma.adminUser.findUnique({ where: { email: TEST_EMAIL } });
    if (admin) {
      await prisma.auditLog.deleteMany({ where: { adminId: admin.id } });
    }
    await deleteTestAdmin(TEST_EMAIL);
    await prisma.$disconnect();
  });

  it("records a login and a create-event action, visible via the audit log endpoint", async () => {
    const createRes = await request(app)
      .post("/api/admin/events")
      .set("Cookie", cookie)
      .send({ name: "Audit Log Test Event" });
    expect(createRes.status).toBe(201);
    eventId = createRes.body.id;

    const logRes = await request(app).get("/api/admin/audit-log?limit=20").set("Cookie", cookie);
    expect(logRes.status).toBe(200);

    const createEntry = logRes.body.find(
      (l: { entity: string; entityId: string; action: string }) => l.entity === "Event" && l.entityId === eventId
    );
    expect(createEntry).toBeDefined();
    expect(createEntry.action).toBe("create");
    expect(createEntry.adminEmail).toBe(TEST_EMAIL);

    const loginEntry = logRes.body.find((l: { action: string; entity: string }) => l.action === "login" && l.entity === "AdminUser");
    expect(loginEntry).toBeDefined();
  });

  it("rejects unauthenticated access", async () => {
    const res = await request(app).get("/api/admin/audit-log");
    expect(res.status).toBe(401);
  });
});

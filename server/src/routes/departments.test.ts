import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createTestAdminSession, deleteTestAdmin } from "../test-utils/auth.js";

const TEST_EMAIL = "departments-test@example.com";

describe("departments", () => {
  const app = createApp();
  let cookie: string;
  const createdIds: string[] = [];

  beforeAll(async () => {
    const session = await createTestAdminSession(app, TEST_EMAIL);
    cookie = session.cookie;
  });

  afterAll(async () => {
    await prisma.department.deleteMany({ where: { id: { in: createdIds } } });
    await deleteTestAdmin(TEST_EMAIL);
    await prisma.$disconnect();
  });

  it("creates a department as admin", async () => {
    const res = await request(app)
      .post("/api/admin/departments")
      .set("Cookie", cookie)
      .send({ nameEn: "Department of Testing" });
    expect(res.status).toBe(201);
    createdIds.push(res.body.id);
  });

  it("public endpoint lists enabled departments", async () => {
    const res = await request(app).get("/api/departments");
    expect(res.status).toBe(200);
    expect(res.body.find((d: { id: string }) => d.id === createdIds[0])).toBeDefined();
  });

  it("disabling removes it from the public endpoint", async () => {
    await request(app).patch(`/api/admin/departments/${createdIds[0]}`).set("Cookie", cookie).send({ enabled: false });
    const res = await request(app).get("/api/departments");
    expect(res.body.find((d: { id: string }) => d.id === createdIds[0])).toBeUndefined();
  });
});

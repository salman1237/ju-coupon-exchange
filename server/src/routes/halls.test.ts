import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";
import { createTestAdminSession, deleteTestAdmin } from "../test-utils/auth.js";

const TEST_EMAIL = "halls-test@example.com";

describe("halls", () => {
  const app = createApp();
  let cookie: string;
  const createdHallIds: string[] = [];

  beforeAll(async () => {
    const session = await createTestAdminSession(app, TEST_EMAIL);
    cookie = session.cookie;
  });

  afterAll(async () => {
    await prisma.hall.deleteMany({ where: { id: { in: createdHallIds } } });
    await deleteTestAdmin(TEST_EMAIL);
    await prisma.$disconnect();
  });

  it("creates a male and a female hall as admin", async () => {
    const male = await request(app)
      .post("/api/admin/halls")
      .set("Cookie", cookie)
      .send({ nameEn: "Test Male Hall", gender: "male" });
    expect(male.status).toBe(201);
    createdHallIds.push(male.body.id);

    const female = await request(app)
      .post("/api/admin/halls")
      .set("Cookie", cookie)
      .send({ nameEn: "Test Female Hall", gender: "female" });
    expect(female.status).toBe(201);
    createdHallIds.push(female.body.id);
  });

  it("public endpoint filters by gender", async () => {
    const res = await request(app).get("/api/halls?gender=male");
    expect(res.status).toBe(200);
    expect(res.body.find((h: { id: string }) => h.id === createdHallIds[0])).toBeDefined();
    expect(res.body.find((h: { id: string }) => h.id === createdHallIds[1])).toBeUndefined();
  });

  it("disabling a hall removes it from the public endpoint", async () => {
    await request(app).patch(`/api/admin/halls/${createdHallIds[0]}`).set("Cookie", cookie).send({ enabled: false });
    const res = await request(app).get("/api/halls?gender=male");
    expect(res.body.find((h: { id: string }) => h.id === createdHallIds[0])).toBeUndefined();

    const adminList = await request(app).get("/api/admin/halls").set("Cookie", cookie);
    expect(adminList.body.find((h: { id: string }) => h.id === createdHallIds[0])).toBeDefined();
  });
});

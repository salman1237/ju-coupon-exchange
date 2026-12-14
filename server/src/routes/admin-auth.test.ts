import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../lib/prisma.js";

const TEST_EMAIL = "admin-auth-test@example.com";
const TEST_PASSWORD = "CorrectHorseBatteryStaple1!";

describe("admin auth", () => {
  const app = createApp();

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
    await prisma.adminUser.upsert({
      where: { email: TEST_EMAIL },
      update: { passwordHash },
      create: { email: TEST_EMAIL, passwordHash },
    });
  });

  afterAll(async () => {
    const admin = await prisma.adminUser.findUnique({ where: { email: TEST_EMAIL } });
    if (admin) {
      await prisma.auditLog.deleteMany({ where: { adminId: admin.id } });
    }
    await prisma.adminUser.deleteMany({ where: { email: TEST_EMAIL } });
    await prisma.$disconnect();
  });

  it("rejects login with wrong password and sets no cookie", async () => {
    const res = await request(app).post("/api/admin/login").send({ email: TEST_EMAIL, password: "wrong" });
    expect(res.status).toBe(401);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("rejects /me without a cookie", async () => {
    const res = await request(app).get("/api/admin/me");
    expect(res.status).toBe(401);
  });

  it("logs in with correct credentials and returns a session cookie", async () => {
    const res = await request(app).post("/api/admin/login").send({ email: TEST_EMAIL, password: TEST_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(TEST_EMAIL);
    expect(res.headers["set-cookie"]).toBeDefined();

    const cookie = res.headers["set-cookie"][0];
    const meRes = await request(app).get("/api/admin/me").set("Cookie", cookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.email).toBe(TEST_EMAIL);
  });

  it("rejects malformed login input", async () => {
    const res = await request(app).post("/api/admin/login").send({ email: "not-an-email" });
    expect(res.status).toBe(400);
  });
});

import type { Express } from "express";
import request from "supertest";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";

export async function createTestAdminSession(app: Express, email: string) {
  const password = "CorrectHorseBatteryStaple1!";
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });

  const res = await request(app).post("/api/admin/login").send({ email, password });
  const cookie = res.headers["set-cookie"][0];
  return { cookie };
}

export async function deleteTestAdmin(email: string) {
  const admin = await prisma.adminUser.findUnique({ where: { email } });
  if (admin) {
    await prisma.auditLog.deleteMany({ where: { adminId: admin.id } });
  }
  await prisma.adminUser.deleteMany({ where: { email } });
}

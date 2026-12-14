import { prisma } from "../lib/prisma.js";

export async function logAdminAction(
  adminId: string,
  action: string,
  entity: string,
  entityId?: string,
  detail?: string
) {
  await prisma.auditLog.create({
    data: { adminId, action, entity, entityId, detail },
  });
}

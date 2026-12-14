import { prisma } from "./prisma.js";

export async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const passwordHash = process.env.ADMIN_PASSWORD_HASH;

  if (!email || !passwordHash) {
    console.log("ADMIN_EMAIL/ADMIN_PASSWORD_HASH not set, skipping admin bootstrap.");
    return;
  }

  await prisma.adminUser.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });
  console.log(`Admin user ensured for ${email}.`);
}

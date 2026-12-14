import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();

type HallSeed = { nameEn: string; nameBn: string | null; gender: "male" | "female" };
type DepartmentSeed = { nameEn: string; nameBn: string | null };

async function main() {
  const halls: { items: HallSeed[] } = JSON.parse(
    readFileSync(join(__dirname, "seed-data", "halls.json"), "utf-8")
  );
  const departments: { items: DepartmentSeed[] } = JSON.parse(
    readFileSync(join(__dirname, "seed-data", "departments.json"), "utf-8")
  );

  for (const hall of halls.items) {
    await prisma.hall.upsert({
      where: { nameEn: hall.nameEn },
      update: { nameBn: hall.nameBn, gender: hall.gender },
      create: { nameEn: hall.nameEn, nameBn: hall.nameBn, gender: hall.gender },
    });
  }
  console.log(`Seeded ${halls.items.length} halls.`);

  for (const dept of departments.items) {
    await prisma.department.upsert({
      where: { nameEn: dept.nameEn },
      update: { nameBn: dept.nameBn },
      create: { nameEn: dept.nameEn, nameBn: dept.nameBn },
    });
  }
  console.log(`Seeded ${departments.items.length} departments/institutes.`);

  const sampleEventName = "Pohela Boishakh Feast 1433";
  const existingEvent = await prisma.event.findFirst({ where: { name: sampleEventName } });
  if (!existingEvent) {
    await prisma.event.create({
      data: {
        name: sampleEventName,
        description: "Sample active event for local development and demos.",
        feastDate: new Date(new Date().getFullYear(), new Date().getMonth(), 14),
        status: "active",
      },
    });
    console.log(`Created sample event "${sampleEventName}".`);
  } else {
    console.log(`Sample event "${sampleEventName}" already exists, skipping.`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

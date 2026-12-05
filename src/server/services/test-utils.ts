import { PrismaClient } from "@prisma/client";

/** Cliente contra la base de tests (prisma/test.db, creada por vitest.global-setup.ts). */
export function createTestDb() {
  return new PrismaClient({ datasourceUrl: "file:./test.db" });
}

let counter = 0;

export async function seedClinic(db: PrismaClient) {
  const n = ++counter;
  const clinic = await db.clinic.create({ data: { name: `Clínica ${n}`, slug: `clinica-${n}-${Date.now()}` } });
  const owner = await db.owner.create({ data: { clinicId: clinic.id, firstName: "Ana", lastName: "Test" } });
  const pet = await db.pet.create({
    data: {
      clinicId: clinic.id,
      name: "Firulais",
      species: "DOG",
      sex: "MALE",
      owners: { create: { ownerId: owner.id, isPrimary: true } },
    },
  });
  const vaccine = await db.eventType.create({
    data: { clinicId: clinic.id, name: "Antirrábica", category: "VACCINE", repeatEveryDays: 365 },
  });
  const consult = await db.eventType.create({
    data: { clinicId: clinic.id, name: "Consulta general", category: "CONSULT", repeatEveryDays: null },
  });
  return { clinic, owner, pet, vaccine, consult };
}

let staffCounter = 0;

/** Staff de prueba en una clínica. */
export async function seedStaff(db: PrismaClient, clinicId: string, role = "ADMIN") {
  const n = ++staffCounter;
  return db.staffUser.create({ data: { clinicId, name: `Staff ${n}`, email: `staff${n}-${Date.now()}@test.vet`, passwordHash: "x", role } });
}

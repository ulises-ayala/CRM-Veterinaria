import type { PrismaClient } from "@prisma/client";

/**
 * Acceso del dueño a datos. REGLA: toda consulta exige el vínculo PetOwner con ese ownerId
 * y que la mascota (y el dueño) pertenezcan a la clínica del slug. Nunca se lee una mascota por id a secas.
 */

export async function getPortalOwner(db: PrismaClient, clinicId: string, ownerId: string) {
  return db.owner.findFirst({ where: { id: ownerId, clinicId } });
}

export async function listOwnerPets(db: PrismaClient, clinicId: string, ownerId: string) {
  return db.pet.findMany({
    where: { clinicId, owners: { some: { ownerId, owner: { clinicId } } } },
    orderBy: [{ deceased: "asc" }, { name: "asc" }],
    include: {
      reminders: {
        where: { status: { in: ["PENDING", "NOTIFIED"] } },
        orderBy: { dueDate: "asc" },
        select: { id: true, title: true, dueDate: true, status: true },
      },
      weights: { orderBy: { date: "desc" }, take: 1 },
    },
  });
}

export async function getOwnerPet(db: PrismaClient, clinicId: string, ownerId: string, petId: string, now: Date = new Date()) {
  return db.pet.findFirst({
    where: { id: petId, clinicId, owners: { some: { ownerId, owner: { clinicId } } } },
    select: {
      id: true,
      name: true,
      species: true,
      breed: true,
      sex: true,
      birthDate: true,
      neutered: true,
      color: true,
      photoUrl: true,
      deceased: true,
      weights: { orderBy: { date: "asc" }, select: { id: true, date: true, weightKg: true, note: true } },
      events: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        select: { id: true, date: true, notes: true, batch: true, weightKg: true, eventType: { select: { name: true, category: true, color: true } } },
      },
      reminders: {
        where: { status: { in: ["PENDING", "NOTIFIED"] } },
        orderBy: { dueDate: "asc" },
        select: { id: true, title: true, dueDate: true, status: true },
      },
      appointments: {
        where: { startsAt: { gte: now }, status: { in: ["SCHEDULED", "CONFIRMED"] } },
        orderBy: { startsAt: "asc" },
        take: 10,
        select: { id: true, startsAt: true, reason: true, status: true, durationMin: true },
      },
    },
  });
}

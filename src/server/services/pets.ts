import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./events";
import { buildPetWhere, type PetFilters } from "@/lib/pet-search";
import { todayDate } from "@/lib/dates";
import { removeAttachmentFiles } from "./attachments";

export interface PetInput {
  name: string;
  species: string;
  breed: string | null;
  sex: string;
  birthDate: Date | null;
  neutered: boolean;
  deceased: boolean;
  adopted: boolean;
  adoptedAt: Date | null;
  color: string | null;
  microchip: string | null;
  photoUrl?: string | null;
  notes: string | null;
}

export async function listPets(
  db: PrismaClient,
  clinicId: string,
  opts: { q?: string; species?: string; filters?: PetFilters; today?: Date } = {},
) {
  const filters: PetFilters = { ...opts.filters, ...(opts.species ? { species: opts.species } : {}) };
  return db.pet.findMany({
    where: buildPetWhere(clinicId, filters, opts.today ?? todayDate(), opts.q),
    orderBy: [{ deceased: "asc" }, { name: "asc" }],
    include: {
      owners: { include: { owner: true }, orderBy: { isPrimary: "desc" } },
      reminders: { where: { status: { in: ["PENDING", "NOTIFIED"] } }, orderBy: { dueDate: "asc" }, take: 1 },
    },
  });
}

export async function getPetDetail(db: PrismaClient, clinicId: string, id: string) {
  return db.pet.findFirst({
    where: { id, clinicId },
    include: {
      owners: { include: { owner: true }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
      weights: { orderBy: { date: "asc" } },
      events: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        include: { eventType: true, staffUser: { select: { name: true } }, attachments: { orderBy: { createdAt: "asc" } } },
      },
      reminders: { orderBy: { dueDate: "asc" }, include: { eventType: true } },
      appointments: { orderBy: { startsAt: "desc" }, take: 20 },
    },
  });
}

export async function createPet(db: PrismaClient, clinicId: string, ownerId: string, input: PetInput) {
  const owner = await db.owner.findFirst({ where: { id: ownerId, clinicId } });
  if (!owner) throw new DomainError("El dueño no existe.");
  return db.pet.create({
    data: { ...input, clinicId, owners: { create: { ownerId: owner.id, isPrimary: true } } },
  });
}

export async function updatePet(db: PrismaClient, clinicId: string, id: string, input: PetInput) {
  const pet = await db.pet.findFirst({ where: { id, clinicId } });
  if (!pet) throw new DomainError("La mascota no existe.");
  return db.pet.update({ where: { id }, data: input });
}

export async function deletePet(db: PrismaClient, clinicId: string, id: string) {
  const pet = await db.pet.findFirst({ where: { id, clinicId } });
  if (!pet) throw new DomainError("La mascota no existe.");
  const files = await db.eventAttachment.findMany({ where: { clinicId, petId: id }, select: { kind: true, storageKey: true } });
  await db.pet.delete({ where: { id } });
  // Con la ficha ya borrada (los adjuntos cayeron en cascada), limpiamos los archivos del disco.
  for (const f of files) await removeAttachmentFiles(clinicId, f).catch(() => {});
}

export async function addPetOwner(db: PrismaClient, clinicId: string, petId: string, ownerId: string) {
  const [pet, owner] = await Promise.all([
    db.pet.findFirst({ where: { id: petId, clinicId } }),
    db.owner.findFirst({ where: { id: ownerId, clinicId } }),
  ]);
  if (!pet || !owner) throw new DomainError("No se encontró la mascota o el dueño.");
  const exists = await db.petOwner.findUnique({ where: { petId_ownerId: { petId, ownerId } } });
  if (exists) throw new DomainError(`${owner.firstName} ya figura como dueño/a.`);
  await db.petOwner.create({ data: { petId, ownerId, isPrimary: false } });
  return owner;
}

export async function removePetOwner(db: PrismaClient, clinicId: string, petId: string, ownerId: string) {
  const pet = await db.pet.findFirst({ where: { id: petId, clinicId }, include: { owners: true } });
  if (!pet) throw new DomainError("La mascota no existe.");
  if (pet.owners.length <= 1) throw new DomainError("La mascota tiene que tener al menos un dueño.");
  const target = pet.owners.find((o) => o.ownerId === ownerId);
  if (!target) throw new DomainError("Ese dueño no está vinculado.");
  await db.$transaction(async (tx) => {
    await tx.petOwner.delete({ where: { petId_ownerId: { petId, ownerId } } });
    if (target.isPrimary) {
      const next = pet.owners.find((o) => o.ownerId !== ownerId)!;
      await tx.petOwner.update({ where: { petId_ownerId: { petId, ownerId: next.ownerId } }, data: { isPrimary: true } });
    }
  });
}

export async function setPrimaryOwner(db: PrismaClient, clinicId: string, petId: string, ownerId: string) {
  const pet = await db.pet.findFirst({ where: { id: petId, clinicId } });
  if (!pet) throw new DomainError("La mascota no existe.");
  await db.$transaction([
    db.petOwner.updateMany({ where: { petId }, data: { isPrimary: false } }),
    db.petOwner.update({ where: { petId_ownerId: { petId, ownerId } }, data: { isPrimary: true } }),
  ]);
}

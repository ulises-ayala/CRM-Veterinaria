import type { PrismaClient } from "@prisma/client";
import { fullName } from "@/lib/format";
import type { ConsentInput, PrescriptionInput } from "@/lib/pet-documents";
import { getPetDocumentBase } from "./documents";
import { DomainError } from "./events";

/**
 * Recetas y consentimientos. Una vez emitidos no se editan: los datos del profesional, del firmante y el peso
 * se copian al documento, así una reimpresión sale igual aunque después cambien en la ficha.
 */

async function professional(db: PrismaClient, clinicId: string, staffUserId: string) {
  const staff = await db.staffUser.findFirst({ where: { id: staffUserId, clinicId, role: { in: ["ADMIN", "VET"] } } });
  if (!staff) throw new DomainError("Elegí un profesional de la clínica.");
  return { staffUserId: staff.id, staffName: staff.name, staffLicense: staff.license };
}

async function signer(db: PrismaClient, clinicId: string, petId: string, ownerId: string | null) {
  if (!ownerId) return {};
  const link = await db.petOwner.findFirst({ where: { petId, ownerId, owner: { clinicId } }, include: { owner: true } });
  if (!link) throw new DomainError("Esa persona no figura como responsable de la mascota.");
  return { ownerName: fullName(link.owner), ownerDni: link.owner.dni };
}

async function requirePet(db: PrismaClient, clinicId: string, petId: string) {
  const pet = await db.pet.findFirst({ where: { id: petId, clinicId }, select: { id: true } });
  if (!pet) throw new DomainError("La mascota no existe.");
}

export async function createPrescription(db: PrismaClient, clinicId: string, input: PrescriptionInput) {
  const { petId, items, date, diagnosis, notes } = input;
  await requirePet(db, clinicId, petId);
  const [who, weight] = await Promise.all([
    professional(db, clinicId, input.staffUserId),
    db.weightRecord.findFirst({ where: { petId, date: { lte: date } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
  ]);
  return db.petDocument.create({
    data: {
      clinicId,
      petId,
      kind: "PRESCRIPTION",
      title: items.map((i) => i.drug).join(", "),
      date,
      ...who,
      weightKg: weight?.weightKg ?? null,
      diagnosis,
      body: notes,
      items: { create: items.map((i, sortOrder) => ({ ...i, sortOrder })) },
    },
  });
}

export async function createConsent(db: PrismaClient, clinicId: string, input: ConsentInput) {
  const { petId, date, title, body } = input;
  await requirePet(db, clinicId, petId);
  const who = await professional(db, clinicId, input.staffUserId);
  const owner = await signer(db, clinicId, petId, input.ownerId);
  return db.petDocument.create({ data: { clinicId, petId, kind: "CONSENT", title, date, ...who, ...owner, body } });
}

export async function listPetDocuments(db: PrismaClient, clinicId: string, petId: string) {
  return db.petDocument.findMany({
    where: { clinicId, petId },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: { id: true, kind: true, title: true, date: true, staffName: true },
  });
}

/** Documento + mascota para imprimir; solo de la clínica indicada. */
export async function getPetDocument(db: PrismaClient, clinicId: string, id: string) {
  const doc = await db.petDocument.findFirst({ where: { id, clinicId }, include: { items: { orderBy: { sortOrder: "asc" } } } });
  if (!doc) throw new DomainError("El documento no existe.");
  return { doc, pet: await getPetDocumentBase(db, { clinicId }, doc.petId) };
}

export async function deletePetDocument(db: PrismaClient, clinicId: string, id: string) {
  const { count } = await db.petDocument.deleteMany({ where: { id, clinicId } });
  if (!count) throw new DomainError("El documento no existe.");
}

import type { PrismaClient } from "@prisma/client";
import { addDays } from "@/lib/dates";
import { DomainError } from "./events";

/** Datos para los documentos imprimibles de una mascota. Staff: por clínica. Dueño: además exige el vínculo PetOwner. */

export type DocumentScope = { clinicId: string; ownerId?: string };

export async function getPetDocumentBase(db: PrismaClient, scope: DocumentScope, petId: string) {
  const pet = await db.pet.findFirst({
    where: {
      id: petId,
      clinicId: scope.clinicId,
      // Si es un dueño, el vínculo se verifica dentro de la misma consulta.
      ...(scope.ownerId ? { owners: { some: { ownerId: scope.ownerId, owner: { clinicId: scope.clinicId } } } } : {}),
    },
    include: {
      clinic: true,
      owners: { include: { owner: true }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
    },
  });
  if (!pet) throw new DomainError("La mascota no existe.");
  return pet;
}

export interface CertificateRow {
  id: string;
  date: Date;
  name: string;
  batch: string | null;
  nextDue: Date | null;
  staffName: string | null;
}

/** Aplicaciones de una categoría (VACCINE | DEWORMING) para los certificados, de la más vieja a la más nueva. */
export async function getCertificateRows(db: PrismaClient, scope: DocumentScope, petId: string, category: "VACCINE" | "DEWORMING"): Promise<CertificateRow[]> {
  await getPetDocumentBase(db, scope, petId);
  const events = await db.event.findMany({
    where: { clinicId: scope.clinicId, petId, eventType: { category } },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    include: { eventType: true, staffUser: { select: { name: true } } },
  });
  return events.map((e) => ({
    id: e.id,
    date: e.date,
    name: e.eventType.name,
    batch: e.batch,
    nextDue: e.eventType.repeatEveryDays != null ? addDays(e.date, e.eventType.repeatEveryDays) : null,
    staffName: e.staffUser?.name ?? null,
  }));
}

/** Ficha clínica completa: historia en orden cronológico inverso, pesos y próximos vencimientos. */
export async function getClinicalSheet(db: PrismaClient, clinicId: string, petId: string) {
  const pet = await getPetDocumentBase(db, { clinicId }, petId);
  const [events, weights, reminders] = await Promise.all([
    db.event.findMany({
      where: { clinicId, petId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: { eventType: true, staffUser: { select: { name: true } }, attachments: { select: { fileName: true, kind: true } } },
    }),
    db.weightRecord.findMany({ where: { petId }, orderBy: { date: "desc" }, take: 12 }),
    db.reminder.findMany({ where: { clinicId, petId, status: { in: ["PENDING", "NOTIFIED"] } }, orderBy: { dueDate: "asc" } }),
  ]);
  return { pet, events, weights, reminders };
}

import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./events";

const OPEN = ["PENDING", "NOTIFIED"];

export async function listOpenReminders(db: PrismaClient, clinicId: string) {
  return db.reminder.findMany({
    where: { clinicId, status: { in: OPEN }, pet: { deceased: false } },
    orderBy: { dueDate: "asc" },
    include: {
      eventType: true,
      pet: { include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" } } } },
    },
  });
}

export async function createManualReminder(
  db: PrismaClient,
  input: { clinicId: string; petId: string; title: string; dueDate: Date; notes?: string | null; eventTypeId?: string | null },
) {
  const pet = await db.pet.findFirst({ where: { id: input.petId, clinicId: input.clinicId } });
  if (!pet) throw new DomainError("La mascota no existe.");
  if (input.eventTypeId) {
    const t = await db.eventType.findFirst({ where: { id: input.eventTypeId, clinicId: input.clinicId } });
    if (!t) throw new DomainError("El tipo de evento no existe.");
  }
  return db.reminder.create({
    data: {
      clinicId: input.clinicId,
      petId: pet.id,
      title: input.title,
      dueDate: input.dueDate,
      notes: input.notes || null,
      eventTypeId: input.eventTypeId ?? null,
    },
  });
}

async function findOpen(db: PrismaClient, clinicId: string, id: string) {
  const r = await db.reminder.findFirst({ where: { id, clinicId } });
  if (!r) throw new DomainError("El recordatorio no existe.");
  if (!OPEN.includes(r.status)) throw new DomainError("Este recordatorio ya está cerrado.");
  return r;
}

/** Posponer = cambiar dueDate. Si estaba avisado, vuelve a PENDING (hay que avisar de nuevo). */
export async function postponeReminder(db: PrismaClient, clinicId: string, id: string, dueDate: Date) {
  await findOpen(db, clinicId, id);
  return db.reminder.update({ where: { id }, data: { dueDate, status: "PENDING", notifiedAt: null } });
}

export async function cancelReminder(db: PrismaClient, clinicId: string, id: string) {
  await findOpen(db, clinicId, id);
  return db.reminder.update({ where: { id }, data: { status: "CANCELLED" } });
}

/** Marca como avisado (NOTIFIED). Si hay dueño + canal, registra la Notification. */
export async function markReminderNotified(
  db: PrismaClient,
  clinicId: string,
  id: string,
  opts?: { channel?: "WHATSAPP" | "EMAIL" | "IN_APP"; ownerId?: string | null; body?: string },
) {
  const r = await findOpen(db, clinicId, id);
  return db.$transaction(async (tx) => {
    const updated = await tx.reminder.update({ where: { id: r.id }, data: { status: "NOTIFIED", notifiedAt: new Date() } });
    if (opts?.channel && opts.ownerId) {
      const owner = await tx.owner.findFirst({ where: { id: opts.ownerId, clinicId } });
      if (owner) {
        await tx.notification.create({
          data: {
            clinicId,
            ownerId: owner.id,
            reminderId: r.id,
            channel: opts.channel,
            status: "SENT",
            body: opts.body ?? r.title,
          },
        });
      }
    }
    return updated;
  });
}

/** "Marcar como avisados" en lote (sin Notification: es un tilde manual). Devuelve cuántos se marcaron. */
export async function markRemindersNotified(db: PrismaClient, clinicId: string, ids: string[]) {
  const res = await db.reminder.updateMany({
    where: { id: { in: ids }, clinicId, status: "PENDING" },
    data: { status: "NOTIFIED", notifiedAt: new Date() },
  });
  return res.count;
}

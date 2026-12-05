import type { Event, Prisma, PrismaClient, Reminder, WeightRecord } from "@prisma/client";
import { addDays } from "@/lib/dates";

export class DomainError extends Error {
  /** Código opcional para que el front distinga casos (ej. "CONFLICT"). */
  code?: string;
}

export interface CreateEventInput {
  clinicId: string;
  petId: string;
  eventTypeId: string;
  /** Fecha de calendario (mediodía UTC). */
  date: Date;
  notes?: string | null;
  staffUserId?: string | null;
  batch?: string | null;
  weightKg?: number | null;
}

export interface CreateEventResult {
  event: Event;
  /** Recordatorio generado por el intervalo del plan sanitario (si corresponde). */
  nextReminder: Reminder | null;
  /** Recordatorios PENDING/NOTIFIED del mismo tipo que se cerraron (DONE). */
  closedReminders: Reminder[];
  weightRecord: WeightRecord | null;
}

/**
 * Regla de negocio 4.1 — todo en UNA transacción:
 *  1. Cierra (DONE + resolvedByEventId) los recordatorios PENDING/NOTIFIED de la misma
 *     mascota y el mismo tipo de evento.
 *  2. Si el tipo tiene repeatEveryDays, crea un Reminder PENDING a event.date + N días.
 *  3. Si viene weightKg, crea un WeightRecord con la misma fecha.
 * Verifica que mascota y tipo pertenezcan a la clínica (multi-tenant).
 */
export async function createEvent(db: PrismaClient, input: CreateEventInput): Promise<CreateEventResult> {
  return db.$transaction((tx) => applyEvent(tx, input));
}

/**
 * La misma regla 4.1 sobre una transacción ya abierta: permite que otros servicios (p. ej. el alta
 * guiada de mascotas) compongan eventos dentro de SU transacción sin duplicar la lógica.
 */
export async function applyEvent(tx: Prisma.TransactionClient, input: CreateEventInput): Promise<CreateEventResult> {
  {
    const [pet, eventType] = await Promise.all([
      tx.pet.findFirst({ where: { id: input.petId, clinicId: input.clinicId } }),
      tx.eventType.findFirst({ where: { id: input.eventTypeId, clinicId: input.clinicId } }),
    ]);
    if (!pet) throw new DomainError("La mascota no existe.");
    if (!eventType) throw new DomainError("El tipo de evento no existe.");

    const weightKg = input.weightKg ?? null;

    const event = await tx.event.create({
      data: {
        clinicId: input.clinicId,
        petId: pet.id,
        eventTypeId: eventType.id,
        date: input.date,
        notes: input.notes || null,
        staffUserId: input.staffUserId ?? null,
        batch: input.batch || null,
        weightKg,
      },
    });

    // 1. Cerrar el ciclo anterior
    const open = await tx.reminder.findMany({
      where: {
        clinicId: input.clinicId,
        petId: pet.id,
        eventTypeId: eventType.id,
        status: { in: ["PENDING", "NOTIFIED"] },
      },
    });
    let closedReminders: Reminder[] = [];
    if (open.length > 0) {
      await tx.reminder.updateMany({
        where: { id: { in: open.map((r) => r.id) } },
        data: { status: "DONE", resolvedByEventId: event.id },
      });
      closedReminders = open.map((r) => ({ ...r, status: "DONE", resolvedByEventId: event.id }));
    }

    // 2. Próximo recordatorio según el plan sanitario
    let nextReminder: Reminder | null = null;
    if (eventType.repeatEveryDays != null) {
      nextReminder = await tx.reminder.create({
        data: {
          clinicId: input.clinicId,
          petId: pet.id,
          eventTypeId: eventType.id,
          title: eventType.name,
          dueDate: addDays(input.date, eventType.repeatEveryDays),
          status: "PENDING",
          sourceEventId: event.id,
        },
      });
    }

    // 3. Peso
    let weightRecord: WeightRecord | null = null;
    if (weightKg != null) {
      weightRecord = await tx.weightRecord.create({
        data: { petId: pet.id, weightKg, date: input.date, note: `Registrado en ${eventType.name}` },
      });
    }

    return { event, nextReminder, closedReminders, weightRecord };
  }
}

export interface UpdateEventInput {
  notes: string | null;
  batch: string | null;
}

/** Edita las notas y el lote de una atención (la fecha y el tipo no se tocan: ya generaron recordatorios y peso). */
export async function updateEventDetails(db: PrismaClient, clinicId: string, id: string, input: UpdateEventInput) {
  const ev = await db.event.findFirst({ where: { id, clinicId } });
  if (!ev) throw new DomainError("La atención no existe.");
  return db.event.update({ where: { id }, data: { notes: input.notes || null, batch: input.batch || null } });
}

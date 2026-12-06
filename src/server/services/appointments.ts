import type { Appointment, Prisma, PrismaClient } from "@prisma/client";
import { APPOINTMENT_STATUSES, type AppointmentStatus } from "@/lib/constants";
import { BLOCKING_STATUSES, overlaps } from "@/lib/appointments";
import { DomainError } from "./events";

const MIN = 60_000;

/** El turno pisa a otro del mismo profesional. El front lo muestra como aviso y permite "agendar igual". */
export class AppointmentConflictError extends DomainError {
  constructor(public conflicts: { id: string; petName: string; startsAt: Date; durationMin: number; reason: string }[]) {
    super(
      conflicts.length === 1
        ? `Ese profesional ya tiene un turno en ese horario (${conflicts[0].petName}).`
        : `Ese profesional ya tiene ${conflicts.length} turnos en ese horario.`,
    );
    this.code = "CONFLICT";
  }
}

export interface AppointmentInput {
  clinicId: string;
  petId: string;
  startsAt: Date;
  durationMin: number;
  reason: string;
  staffUserId?: string | null;
  serviceTypeId?: string | null;
  /** true = ignorar solapamientos (el usuario ya vio el aviso). */
  allowOverlap?: boolean;
}

/** Turnos activos del mismo profesional que se pisan con [startsAt, startsAt + durationMin). */
export async function findConflicts(
  db: Pick<PrismaClient, "appointment">,
  p: { clinicId: string; staffUserId?: string | null; startsAt: Date; durationMin: number; excludeId?: string },
) {
  if (!p.staffUserId) return [];
  const start = p.startsAt.getTime();
  const end = start + p.durationMin * MIN;
  // Ventana amplia (turnos de hasta 8 h) y se afina en memoria: SQLite no suma minutos.
  const candidates = await db.appointment.findMany({
    where: {
      clinicId: p.clinicId,
      staffUserId: p.staffUserId,
      status: { in: [...BLOCKING_STATUSES] },
      startsAt: { gte: new Date(start - 8 * 60 * MIN), lt: new Date(end) },
      ...(p.excludeId ? { id: { not: p.excludeId } } : {}),
    },
    include: { pet: { select: { name: true } } },
  });
  return candidates
    .filter((a) => overlaps(start, end, a.startsAt.getTime(), a.startsAt.getTime() + a.durationMin * MIN))
    .map((a) => ({ id: a.id, petName: a.pet.name, startsAt: a.startsAt, durationMin: a.durationMin, reason: a.reason }));
}

async function validate(db: PrismaClient, input: AppointmentInput, excludeId?: string) {
  if (Number.isNaN(input.startsAt.getTime())) throw new DomainError("La fecha del turno no es válida.");
  if (!Number.isInteger(input.durationMin) || input.durationMin < 5 || input.durationMin > 480) {
    throw new DomainError("La duración tiene que estar entre 5 minutos y 8 horas.");
  }
  if (!input.reason.trim()) throw new DomainError("Contá brevemente el motivo del turno.");
  const [pet, staff, serviceType] = await Promise.all([
    db.pet.findFirst({ where: { id: input.petId, clinicId: input.clinicId } }),
    input.staffUserId ? db.staffUser.findFirst({ where: { id: input.staffUserId, clinicId: input.clinicId } }) : null,
    input.serviceTypeId ? db.serviceType.findFirst({ where: { id: input.serviceTypeId, clinicId: input.clinicId } }) : null,
  ]);
  if (!pet) throw new DomainError("La mascota no existe.");
  if (pet.deceased) throw new DomainError(`${pet.name} figura en el recuerdo: no se pueden agendar turnos.`);
  if (input.staffUserId && !staff) throw new DomainError("El profesional no existe.");
  if (input.serviceTypeId && !serviceType) throw new DomainError("El tipo de servicio no existe.");
  if (!input.allowOverlap) {
    const conflicts = await findConflicts(db, { ...input, excludeId });
    if (conflicts.length) throw new AppointmentConflictError(conflicts);
  }
  return pet;
}

export async function createAppointment(db: PrismaClient, input: AppointmentInput): Promise<Appointment> {
  const pet = await validate(db, input);
  return db.appointment.create({
    data: {
      clinicId: input.clinicId,
      petId: pet.id,
      startsAt: input.startsAt,
      durationMin: input.durationMin,
      reason: input.reason.trim(),
      staffUserId: input.staffUserId ?? null,
      serviceTypeId: input.serviceTypeId ?? null,
    },
  });
}

async function findOwned(db: PrismaClient, clinicId: string, id: string) {
  const a = await db.appointment.findFirst({ where: { id, clinicId } });
  if (!a) throw new DomainError("El turno no existe.");
  return a;
}

export async function updateAppointment(db: PrismaClient, id: string, input: AppointmentInput): Promise<Appointment> {
  const current = await findOwned(db, input.clinicId, id);
  const pet = await validate(db, input, id);
  // Si se mueve el turno, la confirmación del dueño ya no vale para el nuevo horario.
  const moved = current.startsAt.getTime() !== input.startsAt.getTime();
  return db.appointment.update({
    where: { id },
    data: {
      petId: pet.id,
      startsAt: input.startsAt,
      durationMin: input.durationMin,
      reason: input.reason.trim(),
      staffUserId: input.staffUserId ?? null,
      serviceTypeId: input.serviceTypeId ?? null,
      ...(moved ? { ownerResponse: null, ownerRespondedAt: null } : {}),
    },
  });
}

export async function setAppointmentStatus(db: PrismaClient, clinicId: string, id: string, status: AppointmentStatus) {
  if (!APPOINTMENT_STATUSES.includes(status)) throw new DomainError("Estado inválido.");
  const a = await findOwned(db, clinicId, id);
  // Reactivar un turno cancelado/ausente puede pisar a otro: se vuelve a validar.
  const wasFree = !BLOCKING_STATUSES.includes(a.status as (typeof BLOCKING_STATUSES)[number]);
  const willBlock = BLOCKING_STATUSES.includes(status as (typeof BLOCKING_STATUSES)[number]);
  if (wasFree && willBlock) {
    const conflicts = await findConflicts(db, { clinicId, staffUserId: a.staffUserId, startsAt: a.startsAt, durationMin: a.durationMin, excludeId: a.id });
    if (conflicts.length) throw new AppointmentConflictError(conflicts);
  }
  return db.appointment.update({ where: { id }, data: { status } });
}

export async function deleteAppointment(db: PrismaClient, clinicId: string, id: string) {
  await findOwned(db, clinicId, id);
  await db.appointment.delete({ where: { id } });
}

const appointmentInclude = {
  pet: { include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" } } } },
  staffUser: { select: { id: true, name: true } },
  serviceType: { select: { id: true, name: true, area: true, color: true } },
} satisfies Prisma.AppointmentInclude;

export type AppointmentWithRelations = Prisma.AppointmentGetPayload<{ include: typeof appointmentInclude }>;

/** Turnos en [from, to). Orden cronológico. */
export async function listAppointments(db: PrismaClient, clinicId: string, from: Date, to: Date) {
  return db.appointment.findMany({
    where: { clinicId, startsAt: { gte: from, lt: to } },
    orderBy: { startsAt: "asc" },
    include: appointmentInclude,
  });
}

/** Registra que se avisó el turno por WhatsApp (historial de avisos). */
export async function recordAppointmentNotice(
  db: PrismaClient,
  clinicId: string,
  id: string,
  opts: { ownerId: string; body: string },
) {
  const a = await findOwned(db, clinicId, id);
  const owner = await db.owner.findFirst({ where: { id: opts.ownerId, clinicId } });
  if (!owner) throw new DomainError("El dueño no existe.");
  return db.notification.create({
    data: { clinicId, ownerId: owner.id, appointmentId: a.id, channel: "WHATSAPP", status: "SENT", body: opts.body },
  });
}

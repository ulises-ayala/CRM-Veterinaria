import type { PrismaClient } from "@prisma/client";
import type { AgendaSettingsInput, EventTypeInput } from "@/lib/settings-schemas";
import { serializeBusinessHours } from "@/lib/business-hours";
import { SPECIES } from "@/lib/constants";
import { DomainError } from "./events";

function toData(input: EventTypeInput) {
  // "Todas las especies" (o todas tildadas) se guarda como null.
  const all = input.allSpecies || input.species.length === SPECIES.length;
  return {
    name: input.name,
    category: input.category,
    species: all ? null : [...new Set(input.species)].join(","),
    repeatEveryDays: input.repeats ? (input.repeatEveryDays ?? null) : null,
    active: input.active,
  };
}

export async function listEventTypes(db: PrismaClient, clinicId: string) {
  const rows = await db.eventType.findMany({
    where: { clinicId },
    orderBy: [{ active: "desc" }, { category: "asc" }, { name: "asc" }],
    include: { _count: { select: { events: true } } },
  });
  return rows;
}

export async function createEventType(db: PrismaClient, clinicId: string, input: EventTypeInput) {
  const dup = await db.eventType.findFirst({ where: { clinicId, name: input.name } });
  if (dup) throw new DomainError("Ya existe un tipo de evento con ese nombre.");
  return db.eventType.create({ data: { clinicId, ...toData(input) } });
}

export async function updateEventType(db: PrismaClient, clinicId: string, id: string, input: EventTypeInput) {
  const current = await db.eventType.findFirst({ where: { id, clinicId } });
  if (!current) throw new DomainError("Ese tipo de evento no existe.");
  const dup = await db.eventType.findFirst({ where: { clinicId, name: input.name, NOT: { id } } });
  if (dup) throw new DomainError("Ya existe un tipo de evento con ese nombre.");
  return db.eventType.update({ where: { id }, data: toData(input) });
}

/** Borra solo si nunca se usó; si tiene eventos, hay que desactivarlo (el historial no se pierde). */
export async function deleteEventType(db: PrismaClient, clinicId: string, id: string) {
  const current = await db.eventType.findFirst({ where: { id, clinicId }, include: { _count: { select: { events: true } } } });
  if (!current) throw new DomainError("Ese tipo de evento no existe.");
  if (current._count.events > 0) {
    throw new DomainError("Ya tiene eventos registrados, así que no se puede eliminar. Desactivalo y deja de aparecer al registrar.");
  }
  await db.eventType.delete({ where: { id } });
}

/** Horario de atención y anticipación del aviso de turnos (solo ADMIN, lo exige la action). */
export async function updateAgendaSettings(db: PrismaClient, clinicId: string, input: AgendaSettingsInput) {
  return db.clinic.update({
    where: { id: clinicId },
    data: { noticeLeadHours: input.noticeLeadHours, businessHours: serializeBusinessHours(input.hours) },
  });
}

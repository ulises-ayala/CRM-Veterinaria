import type { PrismaClient, Prisma } from "@prisma/client";
import {
  ACTIVE_TICKET_STATUSES,
  SERVICE_AREAS,
  type ServiceArea,
  type TicketPriority,
  type TicketStatus,
  TICKET_STATUS_LABEL,
} from "@/lib/constants";
import { canTransition, sortQueue, type TicketView } from "@/lib/waiting";
import { formatTime } from "@/lib/dates";
import { fullName } from "@/lib/format";
import { DomainError } from "./events";

const ACTIVE = [...ACTIVE_TICKET_STATUSES];

export interface CheckInInput {
  clinicId: string;
  petId: string;
  createdById?: string | null;
  appointmentId?: string | null;
  serviceTypeId?: string | null;
  area?: string | null;
  priority?: TicketPriority;
  note?: string | null;
  now?: Date;
}

/**
 * Da ingreso a un paciente: desde un turno de hoy o sin turno. No toca el turno (solo el final lo marca atendido).
 * Una mascota no puede estar dos veces en la sala, ni un turno tener dos ingresos activos.
 */
export async function checkIn(db: PrismaClient, input: CheckInInput) {
  const now = input.now ?? new Date();
  let petId = input.petId;
  let serviceTypeId = input.serviceTypeId ?? null;
  let area = input.area ?? null;
  let appointmentId: string | null = null;

  if (input.appointmentId) {
    const appt = await db.appointment.findFirst({ where: { id: input.appointmentId, clinicId: input.clinicId }, include: { serviceType: true } });
    if (!appt) throw new DomainError("El turno no existe.");
    if (appt.status === "CANCELLED") throw new DomainError("Ese turno está cancelado.");
    if (appt.status === "DONE") throw new DomainError("Ese turno ya fue atendido.");
    petId = appt.petId;
    appointmentId = appt.id;
    serviceTypeId = serviceTypeId ?? appt.serviceTypeId;
    area = area ?? appt.serviceType?.area ?? null;
    const dupAppt = await db.waitingTicket.findFirst({ where: { appointmentId: appt.id, status: { in: ACTIVE } } });
    if (dupAppt) throw new DomainError("Ese turno ya tiene el ingreso dado.");
  }

  const pet = await db.pet.findFirst({
    where: { id: petId, clinicId: input.clinicId },
    include: { owners: { orderBy: { isPrimary: "desc" }, take: 1 } },
  });
  if (!pet) throw new DomainError("La mascota no existe.");
  if (pet.deceased) throw new DomainError(`${pet.name} figura en el recuerdo.`);
  const already = await db.waitingTicket.findFirst({ where: { clinicId: input.clinicId, petId, status: { in: ACTIVE } } });
  if (already) throw new DomainError(`${pet.name} ya está en la sala de espera.`);

  if (serviceTypeId) {
    const st = await db.serviceType.findFirst({ where: { id: serviceTypeId, clinicId: input.clinicId } });
    if (!st) throw new DomainError("El tipo de servicio no existe.");
    area = st.area;
  }
  if (area && !(SERVICE_AREAS as readonly string[]).includes(area)) throw new DomainError("El área no es válida.");
  const note = input.note?.trim() ? input.note.trim().slice(0, 300) : null;

  return db.waitingTicket.create({
    data: {
      clinicId: input.clinicId,
      petId,
      ownerId: pet.owners[0]?.ownerId ?? null,
      appointmentId,
      serviceTypeId,
      area: (area ?? "CONSULT") as ServiceArea,
      priority: input.priority === "URGENT" ? "URGENT" : "NORMAL",
      arrivedAt: now,
      createdById: input.createdById ?? null,
      note,
    },
  });
}

export interface ChangeStatusInput {
  clinicId: string;
  id: string;
  to: TicketStatus;
  actorId: string;
  actorRole?: string;
  now?: Date;
}

/**
 * Cambia el estado de un turno de la sala validando la transición.
 *  - CALLED asigna al profesional (si llama recepción y el turno de agenda tiene profesional, queda ese).
 *  - IN_PROGRESS fija quién atiende y cuándo empezó.
 *  - READY_TO_PAY / DONE desde IN_PROGRESS marcan la atención terminada y, si vino de un turno, lo pasan a Atendido.
 * Es atómico: si alguien más ya movió el turno, falla en vez de pisarlo.
 */
export async function changeTicketStatus(db: PrismaClient, input: ChangeStatusInput) {
  const now = input.now ?? new Date();
  const t = await db.waitingTicket.findFirst({ where: { id: input.id, clinicId: input.clinicId }, include: { appointment: { select: { id: true, staffUserId: true, status: true } } } });
  if (!t) throw new DomainError("El turno de la sala no existe.");
  if (!canTransition(t.status, input.to)) {
    throw new DomainError(`No se puede pasar de “${TICKET_STATUS_LABEL[t.status as TicketStatus] ?? t.status}” a “${TICKET_STATUS_LABEL[input.to]}”.`);
  }

  const data: Prisma.WaitingTicketUncheckedUpdateManyInput = { status: input.to };
  switch (input.to) {
    case "CALLED":
      data.calledAt = now;
      data.staffUserId = input.actorRole === "RECEPTION" && t.appointment?.staffUserId ? t.appointment.staffUserId : input.actorId;
      break;
    case "WAITING":
      data.calledAt = null;
      data.staffUserId = null;
      break;
    case "IN_PROGRESS":
      data.startedAt = now;
      data.calledAt = t.calledAt ?? now;
      data.staffUserId = t.staffUserId ?? input.actorId;
      break;
    case "READY_TO_PAY":
    case "DONE":
      if (t.status === "IN_PROGRESS") data.finishedAt = now;
      else data.finishedAt = t.finishedAt ?? now;
      break;
    case "LEFT":
      data.finishedAt = now;
      break;
  }

  const res = await db.waitingTicket.updateMany({ where: { id: t.id, clinicId: input.clinicId, status: t.status }, data });
  if (res.count !== 1) throw new DomainError("Alguien más ya cambió este turno. Actualizá la pantalla.");

  if (t.status === "IN_PROGRESS" && (input.to === "READY_TO_PAY" || input.to === "DONE") && t.appointmentId) {
    await db.appointment.updateMany({ where: { id: t.appointmentId, clinicId: input.clinicId, status: { in: ["SCHEDULED", "CONFIRMED"] } }, data: { status: "DONE" } });
  }
  return db.waitingTicket.findUniqueOrThrow({ where: { id: t.id } });
}

// ───────────────────────── Mensajes ─────────────────────────

export async function postTicketMessage(db: PrismaClient, p: { clinicId: string; ticketId: string; authorId: string; body: string; now?: Date }) {
  const body = p.body.trim();
  if (!body) throw new DomainError("Escribí el mensaje.");
  if (body.length > 500) throw new DomainError("El mensaje es muy largo (máximo 500 caracteres).");
  const t = await db.waitingTicket.findFirst({ where: { id: p.ticketId, clinicId: p.clinicId }, select: { id: true } });
  if (!t) throw new DomainError("El turno de la sala no existe.");
  const now = p.now ?? new Date();
  const msg = await db.waitingMessage.create({ data: { ticketId: t.id, authorId: p.authorId, body, createdAt: now } });
  await markTicketRead(db, p.clinicId, t.id, p.authorId, new Date(now.getTime() + 1));
  return msg;
}

export async function markTicketRead(db: PrismaClient, clinicId: string, ticketId: string, staffUserId: string, now: Date = new Date()) {
  const t = await db.waitingTicket.findFirst({ where: { id: ticketId, clinicId }, select: { id: true } });
  if (!t) throw new DomainError("El turno de la sala no existe.");
  await db.waitingRead.upsert({
    where: { ticketId_staffUserId: { ticketId, staffUserId } },
    create: { ticketId, staffUserId, lastReadAt: now },
    update: { lastReadAt: now },
  });
}

export async function listTicketMessages(db: PrismaClient, clinicId: string, ticketId: string) {
  const rows = await db.waitingMessage.findMany({
    where: { ticketId, ticket: { clinicId } },
    orderBy: { createdAt: "asc" },
    include: { author: { select: { id: true, name: true, role: true } } },
  });
  return rows;
}

export interface UnreadInfo {
  ticketId: string;
  count: number;
  last: { author: string; body: string; at: Date };
  petName: string;
  /** Es un turno mío (lo atiendo o di el ingreso): los mensajes me están dirigidos. */
  mine: boolean;
}

/** Mensajes sin leer de otros, en turnos activos de la sala. */
export async function unreadMessages(db: PrismaClient, clinicId: string, staffUserId: string): Promise<UnreadInfo[]> {
  const tickets = await db.waitingTicket.findMany({
    where: { clinicId, status: { in: ACTIVE }, messages: { some: { authorId: { not: staffUserId } } } },
    select: {
      id: true,
      staffUserId: true,
      createdById: true,
      pet: { select: { name: true } },
      reads: { where: { staffUserId }, select: { lastReadAt: true } },
      messages: { where: { authorId: { not: staffUserId } }, orderBy: { createdAt: "asc" }, select: { body: true, createdAt: true, author: { select: { name: true } } } },
    },
  });
  const out: UnreadInfo[] = [];
  for (const t of tickets) {
    const readAt = t.reads[0]?.lastReadAt;
    const unread = t.messages.filter((m) => !readAt || m.createdAt > readAt);
    if (unread.length === 0) continue;
    const last = unread[unread.length - 1];
    out.push({
      ticketId: t.id,
      count: unread.length,
      last: { author: last.author.name, body: last.body, at: last.createdAt },
      petName: t.pet.name,
      mine: t.staffUserId === staffUserId || t.createdById === staffUserId,
    });
  }
  return out;
}

// ───────────────────────── Lectura ─────────────────────────

const boardInclude = {
  pet: { select: { id: true, name: true, species: true, photoUrl: true } },
  owner: { select: { id: true, firstName: true, lastName: true } },
  serviceType: { select: { name: true, color: true } },
  staffUser: { select: { id: true, name: true } },
  appointment: { select: { id: true, startsAt: true, staffUserId: true } },
  _count: { select: { messages: true } },
} satisfies Prisma.WaitingTicketInclude;

export type BoardTicketRow = Prisma.WaitingTicketGetPayload<{ include: typeof boardInclude }>;

/** Turnos activos de la sala + los que terminaron o se fueron desde `since` (para "Pasaron hoy"). */
export async function listBoard(db: PrismaClient, clinicId: string, since: Date) {
  const [active, past] = await Promise.all([
    db.waitingTicket.findMany({ where: { clinicId, status: { in: ACTIVE } }, include: boardInclude }),
    db.waitingTicket.findMany({
      where: { clinicId, status: { in: ["DONE", "LEFT"] }, finishedAt: { gte: since } },
      include: boardInclude,
      orderBy: { finishedAt: "desc" },
      take: 30,
    }),
  ]);
  return { active: sortQueue(active), past };
}

/** Cuántos pacientes esperan (en espera o ya llamados). Es el número del menú. */
export async function waitingCount(db: PrismaClient, clinicId: string) {
  return db.waitingTicket.count({ where: { clinicId, status: { in: ["WAITING", "CALLED"] } } });
}

/** Comanda/preventa abierta por mascota: para el link "Ir a cobrar". */
export async function pendingSaleByPet(db: PrismaClient, clinicId: string, petIds: string[]) {
  if (petIds.length === 0) return new Map<string, string>();
  const sales = await db.sale.findMany({ where: { clinicId, status: "OPEN", source: { not: "STAY" }, petId: { in: petIds } }, orderBy: { createdAt: "asc" }, select: { id: true, petId: true } });
  const m = new Map<string, string>();
  for (const s of sales) if (s.petId && !m.has(s.petId)) m.set(s.petId, s.id);
  return m;
}

export function toTicketView(
  r: BoardTicketRow,
  ctx: { timeZone: string; unread?: UnreadInfo; pendingSaleId?: string | null },
): TicketView {
  return {
    id: r.id,
    petId: r.petId,
    petName: r.pet.name,
    species: r.pet.species,
    photoUrl: r.pet.photoUrl,
    ownerId: r.owner?.id ?? null,
    ownerName: r.owner ? fullName(r.owner) : null,
    area: r.area,
    serviceName: r.serviceType?.name ?? null,
    serviceColor: r.serviceType?.color ?? null,
    status: r.status as TicketStatus,
    priority: r.priority as TicketPriority,
    arrivedAt: r.arrivedAt.toISOString(),
    calledAt: r.calledAt?.toISOString() ?? null,
    startedAt: r.startedAt?.toISOString() ?? null,
    finishedAt: r.finishedAt?.toISOString() ?? null,
    staffId: r.staffUserId,
    staffName: r.staffUser?.name ?? null,
    apptStaffId: r.appointment?.staffUserId ?? null,
    apptTime: r.appointment ? formatTime(r.appointment.startsAt, ctx.timeZone) : null,
    apptId: r.appointment?.id ?? null,
    note: r.note,
    messageCount: r._count.messages,
    unread: ctx.unread?.count ?? 0,
    lastMessage: ctx.unread ? { author: ctx.unread.last.author, body: ctx.unread.last.body } : null,
    pendingSaleId: ctx.pendingSaleId ?? null,
  };
}

/** Pantalla de llamados: solo nombre, especie, foto y área. Nada del dueño. */
export async function callsForScreen(db: PrismaClient, clinicId: string) {
  const [called, waiting] = await Promise.all([
    db.waitingTicket.findMany({
      where: { clinicId, status: "CALLED" },
      orderBy: { calledAt: "desc" },
      select: { id: true, area: true, calledAt: true, pet: { select: { name: true, species: true, photoUrl: true } } },
    }),
    db.waitingTicket.count({ where: { clinicId, status: "WAITING" } }),
  ]);
  return { called, waiting };
}

import type { Prisma, PrismaClient } from "@prisma/client";
import { diffInDays, toDateOnly } from "@/lib/dates";
import { pendingDoses, stayDayNumber, vitalsAlerts, type DoseState, type VitalsAlert } from "@/lib/stays";

/** Lecturas de internación y guardería: tablero, detalle, calendario, historial y contadores. Todo filtrado por clinicId. */

const PET_SELECT = { id: true, name: true, species: true, breed: true, photoUrl: true, sex: true, birthDate: true } as const;

export interface DoseView {
  orderId: string;
  stayId: string;
  petName: string;
  drug: string;
  dose: string;
  route: string;
  productId: string | null;
  scheduledFor: number;
  state: DoseState;
}

export interface StayCardView {
  id: string;
  kind: string;
  status: string;
  petId: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  ownerName: string | null;
  kennelId: string | null;
  kennelName: string | null;
  kennelArea: string | null;
  admittedAt: number;
  expectedDischargeAt: number | null;
  dayNumber: number;
  reason: string | null;
  responsibleName: string | null;
  lastVitals: { at: number; temperatureC: number | null; heartRate: number | null; respRate: number | null; painScore: number | null } | null;
  lastEntryAt: number | null;
  alerts: VitalsAlert[];
  doses: DoseView[];
  overdueCount: number;
  dueCount: number;
}

/** Dosis sin resolver de las indicaciones activas de las estadías en curso. */
export async function loadPendingDoses(db: PrismaClient, clinicId: string, now: Date, stayId?: string): Promise<DoseView[]> {
  const orders = await db.stayOrder.findMany({
    where: { active: true, stay: { clinicId, status: "ACTIVE", ...(stayId ? { id: stayId } : {}) } },
    include: { stay: { select: { id: true, pet: { select: { name: true } } } }, administrations: { select: { scheduledFor: true } } },
  });
  const out: DoseView[] = [];
  for (const o of orders) {
    const resolved = new Set(o.administrations.map((a) => a.scheduledFor.getTime()));
    for (const d of pendingDoses({ orderId: o.id, startsAt: o.startsAt, everyHours: o.everyHours, endsAt: o.endsAt, active: o.active, resolved, now })) {
      out.push({ orderId: o.id, stayId: o.stay.id, petName: o.stay.pet.name, drug: o.drug, dose: o.dose, route: o.route, productId: o.productId, scheduledFor: d.scheduledFor.getTime(), state: d.state });
    }
  }
  return out.sort((a, b) => a.scheduledFor - b.scheduledFor);
}

/** Estadías en curso y reservadas con lo que necesita una tarjeta del tablero. */
export async function listBoard(db: PrismaClient, clinicId: string, now: Date, timeZone: string) {
  const [stays, doses] = await Promise.all([
    db.stay.findMany({
      where: { clinicId, status: { in: ["ACTIVE", "RESERVED"] } },
      orderBy: { admittedAt: "asc" },
      include: {
        pet: { select: { ...PET_SELECT, owners: { include: { owner: { select: { firstName: true, lastName: true } } }, orderBy: { isPrimary: "desc" }, take: 1 } } },
        kennel: { select: { id: true, name: true, area: true } },
        responsible: { select: { name: true } },
        entries: { orderBy: { at: "desc" }, take: 30, select: { at: true, temperatureC: true, heartRate: true, respRate: true, painScore: true, appetite: true } },
      },
    }),
    loadPendingDoses(db, clinicId, now),
  ]);
  const dosesBy = new Map<string, DoseView[]>();
  for (const d of doses) dosesBy.set(d.stayId, [...(dosesBy.get(d.stayId) ?? []), d]);
  const cards: StayCardView[] = stays.map((s) => {
    const vit = s.entries.find((e) => e.temperatureC != null || e.heartRate != null || e.respRate != null || e.painScore != null) ?? null;
    const latest = s.entries[0] ?? null;
    const mine = dosesBy.get(s.id) ?? [];
    const alerts = s.status === "ACTIVE" && vit ? vitalsAlerts({ temperatureC: vit.temperatureC, painScore: vit.painScore, appetite: s.entries.find((e) => e.appetite)?.appetite }) : [];
    const o = s.pet.owners[0]?.owner;
    return {
      id: s.id,
      kind: s.kind,
      status: s.status,
      petId: s.pet.id,
      petName: s.pet.name,
      species: s.pet.species,
      photoUrl: s.pet.photoUrl,
      ownerName: o ? `${o.firstName} ${o.lastName}`.trim() : null,
      kennelId: s.kennel?.id ?? null,
      kennelName: s.kennel?.name ?? null,
      kennelArea: s.kennel?.area ?? null,
      admittedAt: s.admittedAt.getTime(),
      expectedDischargeAt: s.expectedDischargeAt?.getTime() ?? null,
      dayNumber: stayDayNumber(s.admittedAt, now, timeZone),
      reason: s.reason,
      responsibleName: s.responsible?.name ?? null,
      lastVitals: vit ? { at: vit.at.getTime(), temperatureC: vit.temperatureC, heartRate: vit.heartRate, respRate: vit.respRate, painScore: vit.painScore } : null,
      lastEntryAt: latest?.at.getTime() ?? null,
      alerts,
      doses: mine,
      overdueCount: mine.filter((d) => d.state === "OVERDUE").length,
      dueCount: mine.filter((d) => d.state === "DUE").length,
    };
  });
  return { cards, doses };
}

/** Jaulas con quién las ocupa ahora (para el mapa del tablero). */
export async function kennelMap(db: PrismaClient, clinicId: string) {
  return db.kennel.findMany({
    where: { clinicId, active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, area: true, size: true, stays: { where: { status: "ACTIVE" }, select: { id: true } } },
  });
}

/** Cantidad de estadías en curso (insignia del menú). */
export async function activeStayCount(db: PrismaClient, clinicId: string) {
  return db.stay.count({ where: { clinicId, status: "ACTIVE" } });
}

/** Resumen para el inicio: internados, en guardería y dosis atrasadas. */
export async function stayHomeSummary(db: PrismaClient, clinicId: string, now: Date) {
  const [hospitalized, boarding, doses] = await Promise.all([
    db.stay.count({ where: { clinicId, status: "ACTIVE", kind: "HOSPITALIZATION" } }),
    db.stay.count({ where: { clinicId, status: "ACTIVE", kind: "BOARDING" } }),
    loadPendingDoses(db, clinicId, now),
  ]);
  return { hospitalized, boarding, overdueDoses: doses.filter((d) => d.state === "OVERDUE").length, dueDoses: doses.filter((d) => d.state === "DUE").length };
}

/** Estadía en curso de una mascota (para el cartel de su ficha). */
export async function petCurrentStay(db: PrismaClient, clinicId: string, petId: string) {
  return db.stay.findFirst({
    where: { clinicId, petId, status: "ACTIVE" },
    select: { id: true, kind: true, admittedAt: true, expectedDischargeAt: true, kennel: { select: { name: true } } },
  });
}

export async function petReservedStays(db: PrismaClient, clinicId: string, petId: string) {
  return db.stay.findMany({ where: { clinicId, petId, status: "RESERVED" }, orderBy: { admittedAt: "asc" }, select: { id: true, kind: true, admittedAt: true, expectedDischargeAt: true } });
}

const DETAIL_INCLUDE = {
  pet: { select: { ...PET_SELECT, owners: { include: { owner: true }, orderBy: { isPrimary: "desc" as const } } } },
  owner: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
  kennel: true,
  responsible: { select: { id: true, name: true } },
  dischargedBy: { select: { id: true, name: true } },
  entries: { orderBy: { at: "desc" as const }, include: { author: { select: { id: true, name: true } } } },
  orders: { orderBy: { createdAt: "asc" as const }, include: { administrations: { orderBy: { scheduledFor: "desc" as const }, include: { givenBy: { select: { name: true } } } } } },
  sale: { include: { items: { orderBy: { createdAt: "asc" as const } } } },
  notifications: { orderBy: { sentAt: "desc" as const }, take: 5 },
} satisfies Prisma.StayInclude;

export async function getStayDetail(db: PrismaClient, clinicId: string, id: string) {
  return db.stay.findFirst({ where: { id, clinicId }, include: DETAIL_INCLUDE });
}
export type StayDetail = NonNullable<Awaited<ReturnType<typeof getStayDetail>>>;

export interface HistoryFilters {
  kind?: string;
  q?: string;
  limit?: number;
}

/** Estadías cerradas (con alta o canceladas), la más reciente primero. */
export async function listStayHistory(db: PrismaClient, clinicId: string, f: HistoryFilters = {}) {
  const where: Prisma.StayWhereInput = { clinicId, status: { in: ["DISCHARGED", "CANCELLED"] } };
  if (f.kind === "HOSPITALIZATION" || f.kind === "BOARDING") where.kind = f.kind;
  const terms = (f.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 3);
  if (terms.length) where.AND = terms.map((t) => ({ OR: [{ pet: { name: { contains: t, mode: "insensitive" as const } } }, { owner: { OR: [{ firstName: { contains: t, mode: "insensitive" as const } }, { lastName: { contains: t, mode: "insensitive" as const } }] } }, { reason: { contains: t, mode: "insensitive" as const } }] }));
  return db.stay.findMany({
    where,
    orderBy: [{ dischargedAt: "desc" }, { updatedAt: "desc" }],
    take: Math.min(f.limit ?? 100, 300),
    include: { pet: { select: { id: true, name: true, species: true, photoUrl: true } }, owner: { select: { firstName: true, lastName: true } }, kennel: { select: { name: true } }, sale: { select: { totalCents: true, balanceCents: true } } },
  });
}

export interface CalendarBar {
  stayId: string;
  petName: string;
  kind: string;
  status: string;
  from: number;
  to: number;
  openEnded: boolean;
}
export interface CalendarRow {
  kennelId: string | null;
  name: string;
  area: string | null;
  bars: CalendarBar[];
}

/**
 * Ocupación de las jaulas en `days` días desde `from` (fecha de calendario). Cada estadía en curso o reservada ocupa
 * desde el día de ingreso hasta el de la salida prevista (sin salida prevista, una estadía en curso queda abierta hasta el final).
 * Las reservas son estadías RESERVED: ocupan jaula en el calendario aunque todavía no hayan ingresado.
 */
export async function stayCalendar(db: PrismaClient, clinicId: string, from: Date, days: number, timeZone: string) {
  const kennels = await db.kennel.findMany({ where: { clinicId, active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
  const windowEnd = new Date(from.getTime() + days * 86_400_000);
  const stays = await db.stay.findMany({
    where: { clinicId, status: { in: ["ACTIVE", "RESERVED"] }, admittedAt: { lt: new Date(windowEnd.getTime() + 86_400_000) } },
    include: { pet: { select: { name: true } } },
    orderBy: { admittedAt: "asc" },
  });
  const rows: CalendarRow[] = kennels.map((k) => ({ kennelId: k.id, name: k.name, area: k.area, bars: [] }));
  const loose: CalendarRow = { kennelId: null, name: "Sin jaula asignada", area: null, bars: [] };
  for (const s of stays) {
    const start = Math.max(0, diffInDays(toDateOnly(s.admittedAt, timeZone), from));
    const endRaw = s.expectedDischargeAt ? diffInDays(toDateOnly(s.expectedDischargeAt, timeZone), from) : days - 1;
    if (endRaw < 0) continue;
    const bar: CalendarBar = { stayId: s.id, petName: s.pet.name, kind: s.kind, status: s.status, from: start, to: Math.min(days - 1, Math.max(start, endRaw)), openEnded: !s.expectedDischargeAt };
    const row = rows.find((r) => r.kennelId === s.kennelId) ?? loose;
    row.bars.push(bar);
  }
  if (loose.bars.length) rows.push(loose);
  return rows;
}

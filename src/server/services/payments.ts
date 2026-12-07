import type { Payment, Prisma, PrismaClient } from "@prisma/client";
import {
  DEFAULT_TIMEZONE,
  PAYMENT_CATEGORIES,
  PAYMENT_CATEGORY_LABEL,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  type PaymentCategory,
  type PaymentMethod,
} from "@/lib/constants";
import { dayRange, localToInstant, toDateInput, toLocalDateInput } from "@/lib/dates";
import { percentChange } from "@/lib/money";
import { enumerateBuckets, granularityFor, previousPeriod, type DateRange, type Granularity } from "@/lib/periods";
import { fullName } from "@/lib/format";
import { DomainError } from "./events";

/** Tope razonable por cobro: $ 100.000.000 (evita errores de tipeo con muchos ceros). */
export const MAX_PAYMENT_CENTS = 100_000_000 * 100;

export interface PaymentInput {
  clinicId: string;
  amountCents: number;
  category: string;
  method: string;
  description?: string | null;
  /** Instante real del cobro. */
  paidAt: Date;
  ownerId?: string | null;
  petId?: string | null;
  createdById?: string | null;
}

/**
 * "yyyy-MM-dd" (lo que elige la persona) → instante del cobro.
 * - Hoy: la hora actual (queda ordenado en el día).
 * - Si es el mismo día local que `existing` (edición): se conserva la hora original.
 * - Otro día: mediodía local.
 */
export function resolvePaidAt(dateInput: string, timeZone: string, opts: { existing?: Date; now?: Date } = {}): Date | null {
  const now = opts.now ?? new Date();
  if (dateInput === toLocalDateInput(now, timeZone)) return now;
  if (opts.existing && dateInput === toLocalDateInput(opts.existing, timeZone)) return opts.existing;
  return localToInstant(dateInput, "12:00", timeZone);
}

async function validate(db: PrismaClient, input: PaymentInput, timeZone: string) {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new DomainError("El monto tiene que ser mayor a cero.");
  if (input.amountCents > MAX_PAYMENT_CENTS) throw new DomainError("El monto es demasiado grande. Revisá los ceros.");
  if (!(PAYMENT_CATEGORIES as readonly string[]).includes(input.category)) throw new DomainError("Elegí una categoría válida.");
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.method)) throw new DomainError("Elegí un medio de pago válido.");
  if (Number.isNaN(input.paidAt.getTime())) throw new DomainError("La fecha del cobro no es válida.");
  if (input.paidAt.getTime() > dayRange(new Date(`${toLocalDateInput(new Date(), timeZone)}T12:00:00Z`), timeZone).end.getTime()) {
    throw new DomainError("No se pueden registrar cobros con fecha futura.");
  }
  const description = input.description?.trim() || null;
  if (description && description.length > 300) throw new DomainError("La descripción es muy larga (máximo 300 caracteres).");

  let ownerId = input.ownerId || null;
  const petId = input.petId || null;
  if (ownerId) {
    const o = await db.owner.findFirst({ where: { id: ownerId, clinicId: input.clinicId }, select: { id: true } });
    if (!o) throw new DomainError("El dueño no existe.");
  }
  if (petId) {
    const pet = await db.pet.findFirst({
      where: { id: petId, clinicId: input.clinicId },
      select: { id: true, owners: { select: { ownerId: true, isPrimary: true }, orderBy: { isPrimary: "desc" } } },
    });
    if (!pet) throw new DomainError("La mascota no existe.");
    if (ownerId && !pet.owners.some((o) => o.ownerId === ownerId)) throw new DomainError("Esa mascota no pertenece a ese dueño.");
    // Con mascota y sin dueño: se asigna el principal para que el cobro cuente en "clientes".
    if (!ownerId) ownerId = pet.owners[0]?.ownerId ?? null;
  }
  return { ownerId, petId, description };
}

export async function createPayment(db: PrismaClient, input: PaymentInput, timeZone = DEFAULT_TIMEZONE): Promise<Payment> {
  const v = await validate(db, input, timeZone);
  return db.payment.create({
    data: {
      clinicId: input.clinicId,
      amountCents: input.amountCents,
      category: input.category,
      method: input.method,
      description: v.description,
      paidAt: input.paidAt,
      ownerId: v.ownerId,
      petId: v.petId,
      createdById: input.createdById ?? null,
    },
  });
}

export async function getPayment(db: PrismaClient, clinicId: string, id: string) {
  return db.payment.findFirst({ where: { id, clinicId } });
}

export async function updatePayment(db: PrismaClient, id: string, input: PaymentInput, timeZone = DEFAULT_TIMEZONE): Promise<Payment> {
  const existing = await getPayment(db, input.clinicId, id);
  if (!existing) throw new DomainError("El cobro no existe.");
  const v = await validate(db, input, timeZone);
  return db.payment.update({
    where: { id },
    data: {
      amountCents: input.amountCents,
      category: input.category,
      method: input.method,
      description: v.description,
      paidAt: input.paidAt,
      ownerId: v.ownerId,
      petId: v.petId,
    },
  });
}

export async function deletePayment(db: PrismaClient, clinicId: string, id: string): Promise<void> {
  const existing = await getPayment(db, clinicId, id);
  if (!existing) throw new DomainError("El cobro no existe.");
  await db.payment.delete({ where: { id } });
}

export interface PaymentFilters {
  range?: DateRange;
  category?: string;
  method?: string;
  /** Texto: nombre/apellido del dueño, nombre de la mascota o descripción. */
  q?: string;
  /** Tope de filas devueltas (default 400). */
  limit?: number;
  timeZone?: string;
}

function rangeToInstants(range: DateRange, timeZone: string) {
  return { gte: dayRange(range.from, timeZone).start, lt: dayRange(range.to, timeZone).end };
}

export function paymentWhere(clinicId: string, f: PaymentFilters): Prisma.PaymentWhereInput {
  const where: Prisma.PaymentWhereInput = { clinicId };
  const tz = f.timeZone ?? DEFAULT_TIMEZONE;
  if (f.range) where.paidAt = rangeToInstants(f.range, tz);
  if (f.category && (PAYMENT_CATEGORIES as readonly string[]).includes(f.category)) where.category = f.category;
  if (f.method && (PAYMENT_METHODS as readonly string[]).includes(f.method)) where.method = f.method;
  const q = f.q?.trim();
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean).slice(0, 4);
    where.AND = terms.map((t) => ({
      OR: [
        { owner: { firstName: { contains: t, mode: "insensitive" as const } } },
        { owner: { lastName: { contains: t, mode: "insensitive" as const } } },
        { pet: { name: { contains: t, mode: "insensitive" as const } } },
        { description: { contains: t, mode: "insensitive" as const } },
      ],
    }));
  }
  return where;
}

export async function listPayments(db: PrismaClient, clinicId: string, filters: PaymentFilters = {}) {
  const where = paymentWhere(clinicId, filters);
  const limit = Math.min(Math.max(filters.limit ?? 400, 1), 1000);
  const [items, agg] = await Promise.all([
    db.payment.findMany({
      where,
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: {
        owner: { select: { id: true, firstName: true, lastName: true } },
        pet: { select: { id: true, name: true, species: true, photoUrl: true } },
        createdBy: { select: { name: true } },
      },
    }),
    db.payment.aggregate({ where, _sum: { amountCents: true }, _count: true }),
  ]);
  return {
    items,
    totalCents: agg._sum.amountCents ?? 0,
    count: agg._count,
    truncated: agg._count > items.length,
  };
}

/** Cobros de una mascota (para su ficha): más recientes primero + total histórico. */
export async function petPaymentsSummary(db: PrismaClient, clinicId: string, petId: string, limit = 5) {
  const where = { clinicId, petId };
  const [items, agg] = await Promise.all([
    db.payment.findMany({ where, orderBy: { paidAt: "desc" }, take: limit }),
    db.payment.aggregate({ where, _sum: { amountCents: true }, _count: true }),
  ]);
  return { items, totalCents: agg._sum.amountCents ?? 0, count: agg._count };
}

/** Total gastado por un dueño (para su ficha). */
export async function ownerPaymentsTotal(db: PrismaClient, clinicId: string, ownerId: string) {
  const agg = await db.payment.aggregate({ where: { clinicId, ownerId }, _sum: { amountCents: true }, _count: true });
  return { totalCents: agg._sum.amountCents ?? 0, count: agg._count };
}

/** Total cobrado en un rango (para el Inicio). */
export async function totalInRange(db: PrismaClient, clinicId: string, range: DateRange, timeZone: string) {
  const agg = await db.payment.aggregate({
    where: { clinicId, paidAt: rangeToInstants(range, timeZone) },
    _sum: { amountCents: true },
    _count: true,
  });
  return { totalCents: agg._sum.amountCents ?? 0, count: agg._count };
}

// ───────────────────────── Análisis ─────────────────────────

export interface BreakdownRow<K extends string = string> {
  key: K;
  label: string;
  amountCents: number;
  count: number;
  /** 0..1 sobre el total del período. */
  share: number;
}

export interface SeriesPoint {
  /** Primer día del bucket, "yyyy-MM-dd". */
  key: string;
  start: Date;
  end: Date;
  amountCents: number;
  count: number;
}

export interface FinanceSummary {
  range: DateRange;
  previous: DateRange;
  totalCents: number;
  count: number;
  averageCents: number;
  previousTotalCents: number;
  previousCount: number;
  previousAverageCents: number;
  /** % de variación vs el período anterior (1 decimal). null si el anterior es 0. */
  changePct: number | null;
  countChangePct: number | null;
  averageChangePct: number | null;
  byCategory: BreakdownRow<PaymentCategory>[];
  byMethod: BreakdownRow<PaymentMethod>[];
  granularity: Granularity;
  series: SeriesPoint[];
  topClients: { ownerId: string; name: string; amountCents: number; count: number }[];
  /** Cobros sin dueño asociado (ventas de mostrador), para que el total cierre. */
  anonymousCents: number;
}

function breakdown<K extends string>(
  rows: { key: string; amountCents: number }[],
  keys: readonly K[],
  labels: Record<K, string>,
  total: number,
): BreakdownRow<K>[] {
  const acc = new Map<string, { amountCents: number; count: number }>();
  for (const r of rows) {
    const cur = acc.get(r.key) ?? { amountCents: 0, count: 0 };
    cur.amountCents += r.amountCents;
    cur.count += 1;
    acc.set(r.key, cur);
  }
  return keys
    .filter((k) => acc.has(k))
    .map((k) => ({ key: k, label: labels[k], ...acc.get(k)!, share: total > 0 ? acc.get(k)!.amountCents / total : 0 }))
    .sort((a, b) => b.amountCents - a.amountCents);
}

/** Métricas del período. El permiso (solo ADMIN) lo chequea quien llama. */
export async function financeSummary(
  db: PrismaClient,
  clinicId: string,
  opts: { range: DateRange; timeZone: string; topClients?: number },
): Promise<FinanceSummary> {
  const { range, timeZone } = opts;
  const previous = previousPeriod(range);
  const select = { amountCents: true, paidAt: true, category: true, method: true, ownerId: true } as const;
  const [rows, prevAgg] = await Promise.all([
    db.payment.findMany({ where: { clinicId, paidAt: rangeToInstants(range, timeZone) }, select }),
    db.payment.aggregate({
      where: { clinicId, paidAt: rangeToInstants(previous, timeZone) },
      _sum: { amountCents: true },
      _count: true,
    }),
  ]);

  const totalCents = rows.reduce((n, r) => n + r.amountCents, 0);
  const count = rows.length;
  // Ticket promedio en pesos enteros (los centavos del promedio no aportan).
  const averageCents = count ? Math.round(totalCents / count / 100) * 100 : 0;
  const previousTotalCents = prevAgg._sum.amountCents ?? 0;
  const previousCount = prevAgg._count;
  const previousAverageCents = previousCount ? Math.round(previousTotalCents / previousCount / 100) * 100 : 0;

  // Serie temporal
  const granularity = granularityFor(range);
  const buckets = enumerateBuckets(range, granularity);
  const series: SeriesPoint[] = buckets.map((b) => ({ key: b.key, start: b.start, end: b.end, amountCents: 0, count: 0 }));
  const indexByDay = new Map<string, number>();
  buckets.forEach((b, i) => {
    for (let d = b.start; d <= b.end; d = new Date(d.getTime() + 86_400_000)) indexByDay.set(toDateInput(d), i);
  });
  for (const r of rows) {
    const i = indexByDay.get(toLocalDateInput(r.paidAt, timeZone));
    if (i === undefined) continue;
    series[i].amountCents += r.amountCents;
    series[i].count += 1;
  }

  // Clientes
  const byOwner = new Map<string, { amountCents: number; count: number }>();
  let anonymousCents = 0;
  for (const r of rows) {
    if (!r.ownerId) {
      anonymousCents += r.amountCents;
      continue;
    }
    const cur = byOwner.get(r.ownerId) ?? { amountCents: 0, count: 0 };
    cur.amountCents += r.amountCents;
    cur.count += 1;
    byOwner.set(r.ownerId, cur);
  }
  const top = [...byOwner.entries()].sort((a, b) => b[1].amountCents - a[1].amountCents).slice(0, opts.topClients ?? 5);
  const owners = top.length
    ? await db.owner.findMany({ where: { clinicId, id: { in: top.map(([id]) => id) } }, select: { id: true, firstName: true, lastName: true } })
    : [];
  const nameOf = new Map(owners.map((o) => [o.id, fullName(o)]));

  return {
    range,
    previous,
    totalCents,
    count,
    averageCents,
    previousTotalCents,
    previousCount,
    previousAverageCents,
    changePct: percentChange(totalCents, previousTotalCents),
    countChangePct: percentChange(count, previousCount),
    averageChangePct: percentChange(averageCents, previousAverageCents),
    byCategory: breakdown(rows.map((r) => ({ key: r.category, amountCents: r.amountCents })), PAYMENT_CATEGORIES, PAYMENT_CATEGORY_LABEL, totalCents),
    byMethod: breakdown(rows.map((r) => ({ key: r.method, amountCents: r.amountCents })), PAYMENT_METHODS, PAYMENT_METHOD_LABEL, totalCents),
    granularity,
    series,
    topClients: top.map(([ownerId, v]) => ({ ownerId, name: nameOf.get(ownerId) ?? "Dueño", ...v })),
    anonymousCents,
  };
}

/** Candidatos para el selector de cliente: mascotas vivas (con su dueño principal) y dueños. */
export async function listPaymentClients(db: PrismaClient, clinicId: string) {
  const [pets, owners] = await Promise.all([
    db.pet.findMany({
      where: { clinicId, deceased: false },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        species: true,
        photoUrl: true,
        owners: { orderBy: { isPrimary: "desc" }, take: 1, select: { owner: { select: { id: true, firstName: true, lastName: true } } } },
      },
    }),
    db.owner.findMany({
      where: { clinicId },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      select: { id: true, firstName: true, lastName: true, _count: { select: { pets: true } } },
    }),
  ]);
  return {
    pets: pets.map((p) => {
      const o = p.owners[0]?.owner;
      return { id: p.id, name: p.name, species: p.species, photoUrl: p.photoUrl, ownerId: o?.id ?? null, ownerName: o ? fullName(o) : null };
    }),
    owners: owners.map((o) => ({ id: o.id, name: fullName(o), petCount: o._count.pets })),
  };
}

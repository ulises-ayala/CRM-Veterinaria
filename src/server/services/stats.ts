import type { PrismaClient } from "@prisma/client";
import { EVENT_CATEGORY_LABEL, SPECIES_LABEL, PAYMENT_METHOD_LABEL, type EventCategory, type Species } from "@/lib/constants";
import { dayRange, toLocalDateInput } from "@/lib/dates";
import { fullName, whatsappLink } from "@/lib/format";
import { reminderMessage } from "@/lib/messages";
import { previousPeriod, type DateRange } from "@/lib/periods";
import {
  daysOverdue,
  lastMonthKeys,
  monthLabel,
  monthsAgoStart,
  netLineCents,
  topWithOthers,
  type RankItem,
} from "@/lib/stats";

/** Texto de las celdas sin valor en los reportes y el cubo. */
export const NO_DATA = "Sin dato";

/** Rango de fechas de calendario (inclusivo) → instantes [inicio, fin) en la zona de la clínica. */
export function rangeInstants(range: DateRange, timeZone: string): { start: Date; end: Date } {
  return { start: dayRange(range.from, timeZone).start, end: dayRange(range.to, timeZone).end };
}

/** Dueño principal de una mascota (el marcado como principal; si no hay, el primero). */
export function primaryOwnerOf<T extends { isPrimary: boolean }>(owners: T[]): T | undefined {
  return owners.find((o) => o.isPrimary) ?? owners[0];
}

export const speciesLabel = (s: string | null | undefined) => (s ? (SPECIES_LABEL[s as Species] ?? s) : NO_DATA);
export const categoryLabel = (c: string) => EVENT_CATEGORY_LABEL[c as EventCategory] ?? c;

// ───────────────────────── Renglones de venta ─────────────────────────

export interface SaleLine {
  saleId: string;
  /** Mes local "yyyy-MM". */
  month: string;
  seller: string;
  rubro: string;
  productKey: string;
  productName: string;
  kind: string;
  qtyMilli: number;
  unitLabel: string;
  /** Importe neto (con el descuento global prorrateado). */
  netCents: number;
  /** Costo total del renglón (0 si no se conoce). */
  costCents: number;
  species: string;
  zone: string;
  method: string;
}

export const NO_RUBRO = "Sin rubro";

/** Renglones de las ventas cobradas (no anuladas) de un período, ya con todas las dimensiones del análisis. */
export async function loadSaleLines(db: PrismaClient, clinicId: string, range: DateRange, timeZone: string): Promise<SaleLine[]> {
  const { start, end } = rangeInstants(range, timeZone);
  const sales = await db.sale.findMany({
    where: { clinicId, status: "COMPLETED", completedAt: { gte: start, lt: end } },
    select: {
      id: true,
      completedAt: true,
      subtotalCents: true,
      totalCents: true,
      seller: { select: { name: true } },
      owner: { select: { locality: true } },
      pet: { select: { species: true } },
      payments: { select: { method: true } },
      items: {
        select: {
          productId: true,
          kind: true,
          description: true,
          qtyMilli: true,
          unitLabel: true,
          lineTotalCents: true,
          costCents: true,
          product: { select: { name: true, category: { select: { name: true } } } },
        },
      },
    },
  });
  const out: SaleLine[] = [];
  for (const s of sales) {
    const methods = [...new Set(s.payments.map((p) => p.method))];
    const method = methods.length === 0 ? "A cuenta" : methods.length === 1 ? (PAYMENT_METHOD_LABEL[methods[0] as keyof typeof PAYMENT_METHOD_LABEL] ?? methods[0]) : "Mixto";
    const month = toLocalDateInput(s.completedAt!, timeZone).slice(0, 7);
    for (const it of s.items) {
      out.push({
        saleId: s.id,
        month,
        seller: s.seller?.name ?? NO_DATA,
        rubro: it.product?.category?.name ?? NO_RUBRO,
        productKey: it.productId ?? `d:${it.description}`,
        productName: it.product?.name ?? it.description,
        kind: it.kind,
        qtyMilli: it.qtyMilli,
        unitLabel: it.unitLabel,
        netCents: netLineCents(it.lineTotalCents, s.subtotalCents, s.totalCents),
        costCents: Math.round((it.costCents * it.qtyMilli) / 1000),
        species: speciesLabel(s.pet?.species),
        zone: s.owner?.locality?.trim() || NO_DATA,
        method,
      });
    }
  }
  return out;
}

// ───────────────────────── Indicadores ─────────────────────────

export interface Pair {
  cur: number;
  prev: number;
}

export interface OverdueRow {
  reminderId: string;
  petId: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  title: string;
  dueDate: Date;
  days: number;
  ownerId: string | null;
  ownerName: string | null;
  phone: string | null;
  waHref: string | null;
}

export interface TopProduct {
  key: string;
  name: string;
  revenueCents: number;
  qtyMilli: number;
  unitLabel: string;
}

export interface Indicators {
  range: DateRange;
  previous: DateRange;
  people: {
    activeClients: number;
    patientsAlive: number;
    bySpecies: { key: string; label: string; count: number }[];
    newClients: Pair;
    newPatients: Pair;
    byZone: RankItem[];
    zoneTotal: number;
    evolution: { key: string; label: string; fullLabel: string; newClients: number; visits: number }[];
  };
  visits: {
    total: Pair;
    byCategory: { key: string; label: string; count: number }[];
    appointments: { total: number; done: number; noShow: number; cancelled: number; prevTotal: number };
  };
  health: {
    vaccines: Pair;
    deworming: Pair;
    overdue: { total: number; vaccines: number; deworming: number; byType: RankItem[]; longest: OverdueRow[] };
  };
  sales: null | {
    revenue: Pair;
    tickets: Pair;
    average: Pair;
    topByRevenue: TopProduct[];
    topByQty: TopProduct[];
    byRubro: RankItem[];
  };
}

const ZONE_TOP = 7;
const TOP_PRODUCTS = 8;

export async function indicators(
  db: PrismaClient,
  clinicId: string,
  opts: { range: DateRange; timeZone: string; today: Date; clinicName: string; includeSales: boolean },
): Promise<Indicators> {
  const { range, timeZone: tz, today } = opts;
  const previous = previousPeriod(range);
  const cur = rangeInstants(range, tz);
  const prev = rangeInstants(previous, tz);
  const monthKeys = lastMonthKeys(today, 12);
  const evoStart = rangeInstants({ from: monthsAgoStart(today, 12), to: today }, tz);

  // Las atenciones tienen fecha de calendario (mediodía UTC): se filtran con el rango de fechas, sin pasar por instantes.
  const eventsIn = (r: DateRange) =>
    db.event.findMany({
      where: { clinicId, date: { gte: r.from, lte: r.to } },
      select: { eventType: { select: { category: true } } },
    });

  const [
    activeClients,
    petsAlive,
    newClientsCur,
    newClientsPrev,
    newPetsCur,
    newPetsPrev,
    eventsCur,
    eventsPrev,
    apptsCur,
    apptsPrevCount,
    evoOwners,
    evoEvents,
    overdue,
  ] = await Promise.all([
    db.owner.count({ where: { clinicId, pets: { some: { pet: { deceased: false } } } } }),
    db.pet.findMany({
      where: { clinicId, deceased: false },
      select: { species: true, owners: { select: { isPrimary: true, owner: { select: { locality: true } } } } },
    }),
    db.owner.count({ where: { clinicId, createdAt: { gte: cur.start, lt: cur.end } } }),
    db.owner.count({ where: { clinicId, createdAt: { gte: prev.start, lt: prev.end } } }),
    db.pet.count({ where: { clinicId, createdAt: { gte: cur.start, lt: cur.end } } }),
    db.pet.count({ where: { clinicId, createdAt: { gte: prev.start, lt: prev.end } } }),
    eventsIn(range),
    eventsIn(previous),
    db.appointment.findMany({ where: { clinicId, startsAt: { gte: cur.start, lt: cur.end } }, select: { status: true } }),
    db.appointment.count({ where: { clinicId, startsAt: { gte: prev.start, lt: prev.end } } }),
    db.owner.findMany({ where: { clinicId, createdAt: { gte: evoStart.start } }, select: { createdAt: true } }),
    db.event.findMany({ where: { clinicId, date: { gte: monthsAgoStart(today, 12) } }, select: { date: true } }),
    db.reminder.findMany({
      where: {
        clinicId,
        status: { in: ["PENDING", "NOTIFIED"] },
        dueDate: { lt: today },
        pet: { deceased: false },
        eventType: { category: { in: ["VACCINE", "DEWORMING"] } },
      },
      orderBy: { dueDate: "asc" },
      select: {
        id: true,
        petId: true,
        title: true,
        dueDate: true,
        eventType: { select: { name: true, category: true } },
        pet: {
          select: {
            name: true,
            species: true,
            photoUrl: true,
            owners: { select: { isPrimary: true, owner: { select: { id: true, firstName: true, lastName: true, phone: true } } } },
          },
        },
      },
    }),
  ]);

  // Personas
  const speciesCount = new Map<string, number>();
  const zoneCount = new Map<string, number>();
  for (const p of petsAlive) {
    speciesCount.set(p.species, (speciesCount.get(p.species) ?? 0) + 1);
    const loc = primaryOwnerOf(p.owners)?.owner.locality?.trim() || NO_DATA;
    zoneCount.set(loc, (zoneCount.get(loc) ?? 0) + 1);
  }
  const bySpecies = [...speciesCount.entries()]
    .map(([key, count]) => ({ key, label: speciesLabel(key), count }))
    .sort((a, b) => b.count - a.count);
  const byZone = topWithOthers([...zoneCount.entries()].map(([label, value]) => ({ label, value })), ZONE_TOP, { tail: [NO_DATA] });

  const evoClients = new Map<string, number>();
  for (const o of evoOwners) {
    const k = toLocalDateInput(o.createdAt, tz).slice(0, 7);
    evoClients.set(k, (evoClients.get(k) ?? 0) + 1);
  }
  const evoVisits = new Map<string, number>();
  for (const e of evoEvents) {
    const k = e.date.toISOString().slice(0, 7);
    evoVisits.set(k, (evoVisits.get(k) ?? 0) + 1);
  }
  const evolution = monthKeys.map((key) => ({
    key,
    label: monthLabel(key),
    fullLabel: monthLabel(key, true),
    newClients: evoClients.get(key) ?? 0,
    visits: evoVisits.get(key) ?? 0,
  }));

  // Visitas
  const countCats = (list: { eventType: { category: string } }[]) => {
    const m = new Map<string, number>();
    for (const e of list) m.set(e.eventType.category, (m.get(e.eventType.category) ?? 0) + 1);
    return m;
  };
  const catsCur = countCats(eventsCur);
  const catsPrev = countCats(eventsPrev);
  const byCategory = [...catsCur.entries()].map(([key, count]) => ({ key, label: categoryLabel(key), count })).sort((a, b) => b.count - a.count);
  const apptCount = (s: string) => apptsCur.filter((a) => a.status === s).length;

  // Vencidos
  const overdueRows: OverdueRow[] = overdue.map((r) => {
    const o = primaryOwnerOf(r.pet.owners)?.owner;
    const days = daysOverdue(r.dueDate, today);
    const msg = reminderMessage({ ownerFirstName: o?.firstName, clinicName: opts.clinicName, petName: r.pet.name, title: r.title, dueDate: r.dueDate, overdue: true });
    return {
      reminderId: r.id,
      petId: r.petId,
      petName: r.pet.name,
      species: r.pet.species,
      photoUrl: r.pet.photoUrl,
      title: r.title,
      dueDate: r.dueDate,
      days,
      ownerId: o?.id ?? null,
      ownerName: o ? fullName(o) : null,
      phone: o?.phone ?? null,
      waHref: whatsappLink(o?.phone, msg),
    };
  });
  const typeCount = new Map<string, number>();
  for (const r of overdue) {
    const name = r.eventType?.name ?? r.title;
    typeCount.set(name, (typeCount.get(name) ?? 0) + 1);
  }

  // Ventas
  let sales: Indicators["sales"] = null;
  if (opts.includeSales) {
    const [lines, prevSales, curSales] = await Promise.all([
      loadSaleLines(db, clinicId, range, tz),
      db.sale.aggregate({ where: { clinicId, status: "COMPLETED", completedAt: { gte: prev.start, lt: prev.end } }, _sum: { totalCents: true }, _count: true }),
      db.sale.aggregate({ where: { clinicId, status: "COMPLETED", completedAt: { gte: cur.start, lt: cur.end } }, _sum: { totalCents: true }, _count: true }),
    ]);
    const revCur = curSales._sum.totalCents ?? 0;
    const revPrev = prevSales._sum.totalCents ?? 0;
    const byProduct = new Map<string, TopProduct>();
    const byRubro = new Map<string, number>();
    for (const l of lines) {
      const p = byProduct.get(l.productKey) ?? { key: l.productKey, name: l.productName, revenueCents: 0, qtyMilli: 0, unitLabel: l.unitLabel };
      p.revenueCents += l.netCents;
      p.qtyMilli += l.qtyMilli;
      byProduct.set(l.productKey, p);
      byRubro.set(l.rubro, (byRubro.get(l.rubro) ?? 0) + l.netCents);
    }
    const products = [...byProduct.values()];
    sales = {
      revenue: { cur: revCur, prev: revPrev },
      tickets: { cur: curSales._count, prev: prevSales._count },
      average: { cur: curSales._count ? Math.round(revCur / curSales._count) : 0, prev: prevSales._count ? Math.round(revPrev / prevSales._count) : 0 },
      topByRevenue: [...products].sort((a, b) => b.revenueCents - a.revenueCents).slice(0, TOP_PRODUCTS),
      topByQty: [...products].sort((a, b) => b.qtyMilli - a.qtyMilli).slice(0, TOP_PRODUCTS),
      byRubro: topWithOthers([...byRubro.entries()].map(([label, value]) => ({ label, value })), 7, { tail: [NO_RUBRO] }),
    };
  }

  const vaccinesCur = catsCur.get("VACCINE") ?? 0;
  const dewormCur = catsCur.get("DEWORMING") ?? 0;
  return {
    range,
    previous,
    people: {
      activeClients,
      patientsAlive: petsAlive.length,
      bySpecies,
      newClients: { cur: newClientsCur, prev: newClientsPrev },
      newPatients: { cur: newPetsCur, prev: newPetsPrev },
      byZone,
      zoneTotal: zoneCount.size,
      evolution,
    },
    visits: {
      total: { cur: eventsCur.length, prev: eventsPrev.length },
      byCategory,
      appointments: { total: apptsCur.length, done: apptCount("DONE"), noShow: apptCount("NO_SHOW"), cancelled: apptCount("CANCELLED"), prevTotal: apptsPrevCount },
    },
    health: {
      vaccines: { cur: vaccinesCur, prev: catsPrev.get("VACCINE") ?? 0 },
      deworming: { cur: dewormCur, prev: catsPrev.get("DEWORMING") ?? 0 },
      overdue: {
        total: overdue.length,
        vaccines: overdue.filter((r) => r.eventType?.category === "VACCINE").length,
        deworming: overdue.filter((r) => r.eventType?.category === "DEWORMING").length,
        byType: [...typeCount.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 8),
        longest: overdueRows.sort((a, b) => b.days - a.days).slice(0, 8),
      },
    },
    sales,
  };
}

/* Datos de demo de Estadísticas (Fase 15). Idempotente.
 * - Barrios: completa `Owner.locality` de los dueños que no la tienen (de la dirección si menciona una localidad conocida;
 *   si no, de forma determinística).
 * - Historia: solo si todavía no se cargó (la marca es una venta con HISTORY_NOTE). Reparte en los últimos ~17 meses:
 *   altas de dueños y mascotas (con `createdAt` viejo), atenciones, ventas cobradas y turnos con distintos estados,
 *   más 4 clientes que hace meses que no vienen (para el reporte de clientes sin actividad).
 * Las ventas pasan por `completeSale` (mismas reglas que la app); como son historia, se devuelve el stock que descontaron. */
import type { PrismaClient } from "@prisma/client";
import { addDays, todayDate, zonedInstant } from "../src/lib/dates";
import { completeSale } from "../src/server/services/sales";
import { lineTotal, promoPrice } from "../src/lib/sales-math";

export const HISTORY_NOTE = "Venta histórica (demo)";

export const LOCALITIES = ["Ramos Mejía", "Haedo", "Morón", "Castelar", "San Justo", "Villa Luzuriaga", "Ciudadela", "Liniers", "Ituzaingó", "Merlo"];
/** Reparto determinístico de los que no mencionan una localidad (más peso a las cercanas a la clínica). */
const FALLBACK = ["Ramos Mejía", "Villa Luzuriaga", "Liniers", "Haedo", "Ramos Mejía", "Morón", "Ciudadela", "San Justo"];

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function localityFromAddress(address: string | null): string | null {
  if (!address) return null;
  const a = norm(address);
  return LOCALITIES.find((l) => a.includes(norm(l))) ?? null;
}

const EXTRA_OWNERS = [
  { firstName: "Hernán", lastName: "Quiroga", phone: "+54 9 11 5432-1098", email: "hernan.quiroga@gmail.com", address: "Pte. Perón 1220, Ituzaingó", pet: { name: "Bruno", species: "DOG", sex: "MALE", breed: "Labrador" } },
  { firstName: "Silvia", lastName: "Bustos", phone: "+54 9 11 6677-4410", email: "silvia.bustos@hotmail.com", address: "Rivadavia 15200, Ramos Mejía", pet: { name: "Mora", species: "CAT", sex: "FEMALE", breed: "Común europeo" } },
  { firstName: "Darío", lastName: "Paz", phone: "+54 9 11 4120-8873", email: "dario.paz@gmail.com", address: "Gaona 2900, Liniers", pet: { name: "Rocco", species: "DOG", sex: "MALE", breed: "Caniche" } },
  { firstName: "Marcela", lastName: "Ortiz", phone: "+54 9 11 3055-9921", email: "marcela.ortiz@yahoo.com.ar", address: "Av. Rivadavia 17500, Haedo", pet: { name: "Pelusa", species: "CAT", sex: "FEMALE", breed: "Siamés" } },
];

const NOTES = [
  "Control de rutina. Buen estado general.",
  "Consulta por decaimiento. Se indica dieta blanda.",
  "Revisión post tratamiento. Evolución favorable.",
  "Prurito en oídos. Se indican gotas óticas.",
  "Chequeo anual. Sin hallazgos.",
  "Cojera leve. Se indica reposo y antiinflamatorio.",
];

export async function applyStatsDemo(db: PrismaClient, clinicId: string, staff: { adminId: string; vetId: string; receptionId: string }) {
  const log = { localities: 0, owners: 0, events: 0, sales: 0, appointments: 0 };
  const clinic = await db.clinic.findUniqueOrThrow({ where: { id: clinicId }, select: { timezone: true } });
  const tz = clinic.timezone;
  const today = todayDate(tz);

  // ───────── Barrios (idempotente: solo los que faltan) ─────────
  const noLoc = await db.owner.findMany({ where: { clinicId, locality: null }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], select: { id: true, address: true } });
  for (const [i, o] of noLoc.entries()) {
    await db.owner.update({ where: { id: o.id }, data: { locality: localityFromAddress(o.address) ?? FALLBACK[i % FALLBACK.length] } });
    log.localities++;
  }

  // ───────── Historia (una sola vez) ─────────
  if (await db.sale.findFirst({ where: { clinicId, note: HISTORY_NOTE }, select: { id: true } })) return log;

  let state = 15152026;
  const rand = () => ((state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const weighted = <T,>(arr: [T, number][]): T => {
    const total = arr.reduce((n, [, w]) => n + w, 0);
    let r = rand() * total;
    for (const [v, w] of arr) if ((r -= w) <= 0) return v;
    return arr[arr.length - 1][0];
  };
  /** Día de calendario al azar entre `fromAgo` y `toAgo` días atrás, con más peso a lo reciente (la clínica crece). */
  const dayAgo = (fromAgo: number, toAgo: number) => addDays(today, -Math.round(toAgo + (fromAgo - toAgo) * Math.pow(rand(), 1.35)));

  const types = await db.eventType.findMany({ where: { clinicId, active: true } });
  const byName = (n: string) => types.find((t) => t.name === n);
  const speciesOk = (t: { species: string | null }, sp: string) => !t.species || t.species.split(",").includes(sp);
  const typePool = (sp: string): [string, number][] => {
    const pool: [string, number][] = [["Consulta general", 30], ["Control", 14], ["Desparasitación interna", 14], ["Antirrábica", 14], ["Séxtuple / Quíntuple (perro)", 10], ["Triple felina", 10], ["Desparasitación externa (pipeta)", 8], ["Baño y corte", 8], ["Análisis de sangre", 3], ["Radiografía", 2], ["Ecografía", 2], ["Castración", 1]];
    return pool.filter(([n]) => { const t = byName(n); return t && speciesOk(t, sp); });
  };

  const pets = await db.pet.findMany({
    where: { clinicId, deceased: false },
    orderBy: { name: "asc" },
    select: { id: true, species: true, owners: { orderBy: { isPrimary: "desc" }, take: 1, select: { ownerId: true } } },
  });
  const owners = await db.owner.findMany({ where: { clinicId }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], select: { id: true } });

  // Altas escalonadas: los dueños se registraron a lo largo de ~17 meses (los primeros, hace más).
  const createdAtOf = new Map<string, Date>();
  for (const [i, o] of owners.entries()) {
    const monthsAgo = 17 - (i / Math.max(owners.length - 1, 1)) * 16.4;
    const at = zonedInstant(-Math.round(monthsAgo * 30.4) + Math.round(rand() * 6), 10 + Math.floor(rand() * 6), 0, tz);
    createdAtOf.set(o.id, at);
    await db.owner.update({ where: { id: o.id }, data: { createdAt: at }, select: { id: true } });
  }
  for (const p of pets) {
    const base = createdAtOf.get(p.owners[0]?.ownerId ?? "") ?? zonedInstant(-30, 11, 0, tz);
    await db.pet.update({ where: { id: p.id }, data: { createdAt: new Date(base.getTime() + Math.round(rand() * 20) * 86_400_000) }, select: { id: true } });
  }

  // Atenciones históricas
  const doctors = [staff.vetId, staff.vetId, staff.adminId];
  const makeEvents = async (petId: string, species: string, count: number, fromAgo: number, toAgo: number) => {
    const pool = typePool(species);
    for (let k = 0; k < count; k++) {
      const t = byName(weighted(pool))!;
      await db.event.create({
        data: { clinicId, petId, eventTypeId: t.id, date: dayAgo(fromAgo, toAgo), staffUserId: pick(doctors), notes: t.category === "CONSULT" || t.category === "CHECKUP" ? pick(NOTES) : null },
        select: { id: true },
      });
      log.events++;
    }
  };
  for (const p of pets) {
    const since = Math.max(Math.round((today.getTime() - (createdAtOf.get(p.owners[0]?.ownerId ?? "") ?? today).getTime()) / 86_400_000), 20);
    await makeEvents(p.id, p.species, 3 + Math.floor(rand() * 5), Math.min(since, 520), 12);
  }

  // Clientes que no vienen hace meses (reporte "Clientes sin actividad")
  const eventType = byName("Consulta general")!;
  for (const [i, x] of EXTRA_OWNERS.entries()) {
    const created = zonedInstant(-(520 - i * 30), 11, 0, tz);
    const owner = await db.owner.create({
      data: { clinicId, firstName: x.firstName, lastName: x.lastName, phone: x.phone, email: x.email, address: x.address, locality: localityFromAddress(x.address), createdAt: created },
    });
    const pet = await db.pet.create({
      data: { clinicId, name: x.pet.name, species: x.pet.species, sex: x.pet.sex, breed: x.pet.breed, neutered: i % 2 === 0, createdAt: created, owners: { create: { ownerId: owner.id, isPrimary: true } } },
    });
    for (const ago of [470 - i * 40, 250 - i * 25]) {
      await db.event.create({ data: { clinicId, petId: pet.id, eventTypeId: eventType.id, date: addDays(today, -ago), staffUserId: staff.vetId, notes: pick(NOTES) } });
      log.events++;
    }
    log.owners++;
  }

  // Ventas históricas (por la misma lógica que la app), devolviendo el stock que descontaron
  const products = await db.product.findMany({ where: { clinicId, active: true, priceMode: "FIXED", unitMode: "UNIT", priceCents: { gt: 0 } }, select: { id: true, kind: true, priceCents: true, promoDiscountPct: true } });
  const services = products.filter((p) => p.kind === "SERVICE");
  const goods = products.filter((p) => p.kind === "PRODUCT");
  const clients = pets.slice(0, 18).map((p) => ({ petId: p.id, ownerId: p.owners[0]?.ownerId ?? null }));
  const sellers = [staff.receptionId, staff.receptionId, staff.adminId, staff.vetId];
  const saleIds: string[] = [];
  const SALES = 110;
  for (let n = 0; n < SALES; n++) {
    const lines: { productId: string; qtyMilli: number }[] = [];
    const count = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < count; k++) {
      const useService = rand() < 0.3 && services.length > 0;
      const p = pick(useService ? services : goods);
      if (!lines.some((l) => l.productId === p.id)) lines.push({ productId: p.id, qtyMilli: (rand() < 0.15 ? 2 : 1) * 1000 });
    }
    const total = lines.reduce((sum, l) => {
      const p = products.find((x) => x.id === l.productId)!;
      return sum + lineTotal(promoPrice(p.priceCents, p.promoDiscountPct), l.qtyMilli, 0);
    }, 0);
    if (total <= 0) continue;
    const day = dayAgo(500, 10);
    const hour = 9 + Math.floor(rand() * 9);
    const at = zonedInstant(Math.round((day.getTime() - today.getTime()) / 86_400_000), hour, Math.floor(rand() * 60), tz);
    const client = rand() < 0.62 ? pick(clients) : { petId: null, ownerId: null };
    const sellerId = pick(sellers);
    const half = rand() < 0.12 ? Math.round(total / 2 / 100) * 100 : 0;
    const method = weighted<string>([["CASH", 30], ["TRANSFER", 20], ["DEBIT", 22], ["CREDIT", 12], ["MERCADOPAGO", 14]]);
    const payments = half > 0 && half < total ? [{ method: "CASH", amountCents: half }, { method, amountCents: total - half }] : [{ method, amountCents: total }];
    const sale = await completeSale(db, { clinicId, ...client, sellerId, createdById: sellerId, lines, payments, note: HISTORY_NOTE, maxDiscountPct: 100, at });
    saleIds.push(sale.id);
    log.sales++;
  }
  const moves = await db.stockMovement.findMany({ where: { clinicId, saleId: { in: saleIds } }, select: { id: true, productId: true, qtyMilli: true } });
  for (const m of moves) await db.product.update({ where: { id: m.productId }, data: { stockMilli: { decrement: m.qtyMilli } }, select: { id: true } });
  await db.stockMovement.deleteMany({ where: { id: { in: moves.map((m) => m.id) } } });

  // Turnos históricos
  const serviceTypes = await db.serviceType.findMany({ where: { clinicId, active: true }, select: { id: true, name: true, defaultDurationMin: true } });
  const REASONS = ["Control anual", "Vacunación", "Consulta", "Desparasitación", "Baño y corte", "Control post operatorio", "Estudio"];
  for (let n = 0; n < 150; n++) {
    const p = pick(pets);
    const day = dayAgo(500, 9);
    const st = serviceTypes.length ? pick(serviceTypes) : null;
    const status = weighted<string>([["DONE", 72], ["NO_SHOW", 12], ["CANCELLED", 16]]);
    await db.appointment.create({
      data: {
        clinicId,
        petId: p.id,
        startsAt: zonedInstant(Math.round((day.getTime() - today.getTime()) / 86_400_000), 9 + Math.floor(rand() * 9), rand() < 0.5 ? 0 : 30, tz),
        durationMin: st?.defaultDurationMin ?? 30,
        reason: pick(REASONS),
        status,
        staffUserId: pick(doctors),
        serviceTypeId: st?.id ?? null,
      },
      select: { id: true },
    });
    log.appointments++;
  }
  return log;
}

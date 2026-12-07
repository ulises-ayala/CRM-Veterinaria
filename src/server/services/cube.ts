import type { PrismaClient } from "@prisma/client";
import { APPOINTMENT_STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import { CUBE, CUBE_MAX_MONTHS, cubeLabelOf, type CubeConfig } from "@/lib/cube";
import { toLocalDateInput } from "@/lib/dates";
import type { DateRange } from "@/lib/periods";
import { pivot, type FactRow, type PivotResult } from "@/lib/pivot";
import { categoryLabel, loadSaleLines, NO_DATA, primaryOwnerOf, rangeInstants, speciesLabel } from "./stats";

/** Acota el período a `CUBE_MAX_MONTHS` meses hacia atrás desde su fin (lo que se lee de la base nunca crece sin límite). */
export function clampCubeRange(range: DateRange): { range: DateRange; clamped: boolean } {
  const floor = new Date(Date.UTC(range.to.getUTCFullYear(), range.to.getUTCMonth() - (CUBE_MAX_MONTHS - 1), 1, 12));
  if (range.from.getTime() >= floor.getTime()) return { range, clamped: false };
  return { range: { from: floor, to: range.to }, clamped: true };
}

const dayKey = (d: Date) => d.toISOString().slice(0, 7);

/** Trae los hechos del cubo (solo los campos necesarios) ya con todas sus dimensiones. */
export async function loadFacts(db: PrismaClient, clinicId: string, fact: CubeConfig["fact"], range: DateRange, tz: string): Promise<FactRow[]> {
  if (fact === "ventas") {
    const lines = await loadSaleLines(db, clinicId, range, tz);
    return lines.map((l) => ({
      dims: { mes: l.month, rubro: l.rubro, producto: l.productName, tipo: l.kind === "SERVICE" ? "Servicio" : "Producto", vendedor: l.seller, medio: l.method, especie: l.species, zona: l.zone },
      count: 1,
      revenue: l.netCents,
      qty: l.qtyMilli,
      group: l.saleId,
    }));
  }
  const petSelect = { species: true, owners: { select: { isPrimary: true, owner: { select: { locality: true } } } } } as const;
  if (fact === "atenciones") {
    const events = await db.event.findMany({
      where: { clinicId, date: { gte: range.from, lte: range.to } },
      select: {
        date: true,
        petId: true,
        eventType: { select: { name: true, category: true } },
        staffUser: { select: { name: true } },
        pet: { select: petSelect },
      },
    });
    return events.map((e) => ({
      dims: {
        mes: dayKey(e.date),
        tipo: e.eventType.name,
        categoria: categoryLabel(e.eventType.category),
        profesional: e.staffUser?.name ?? NO_DATA,
        especie: speciesLabel(e.pet.species),
        zona: primaryOwnerOf(e.pet.owners)?.owner.locality?.trim() || NO_DATA,
      },
      count: 1,
      revenue: 0,
      qty: 0,
      group: e.petId,
    }));
  }
  const { start, end } = rangeInstants(range, tz);
  const appts = await db.appointment.findMany({
    where: { clinicId, startsAt: { gte: start, lt: end } },
    select: {
      startsAt: true,
      status: true,
      petId: true,
      serviceType: { select: { name: true } },
      staffUser: { select: { name: true } },
      pet: { select: petSelect },
    },
  });
  return appts.map((a) => ({
    dims: {
      mes: toLocalDateInput(a.startsAt, tz).slice(0, 7),
      estado: APPOINTMENT_STATUS_LABEL[a.status as AppointmentStatus] ?? a.status,
      servicio: a.serviceType?.name ?? "Sin servicio",
      profesional: a.staffUser?.name ?? "Sin asignar",
      especie: speciesLabel(a.pet.species),
      zona: primaryOwnerOf(a.pet.owners)?.owner.locality?.trim() || NO_DATA,
    },
    count: 1,
    revenue: 0,
    qty: 0,
    group: a.petId,
  }));
}

export interface CubeResult {
  config: CubeConfig;
  range: DateRange;
  clamped: boolean;
  result: PivotResult;
}

/** Cubo completo: acota el período, trae los hechos y arma la tabla dinámica. */
export async function runCube(db: PrismaClient, clinicId: string, tz: string, config: CubeConfig, requested: DateRange): Promise<CubeResult> {
  const { range, clamped } = clampCubeRange(requested);
  const facts = await loadFacts(db, clinicId, config.fact, range, tz);
  const dims = CUBE[config.fact].dimensions;
  const result = pivot(facts, {
    rowDim: config.rowDim,
    colDim: config.colDim,
    measure: config.measure,
    chronological: dims.filter((d) => d.chronological).map((d) => d.key),
    labelOf: cubeLabelOf,
  });
  return { config, range, clamped, result };
}

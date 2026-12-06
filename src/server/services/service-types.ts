import type { PrismaClient } from "@prisma/client";
import type { ServiceTypeInput } from "@/lib/settings-schemas";
import { DomainError } from "./events";

async function checkProduct(db: PrismaClient, clinicId: string, productId: string | null) {
  if (!productId) return;
  const p = await db.product.findFirst({ where: { id: productId, clinicId, kind: "SERVICE" } });
  if (!p) throw new DomainError("El servicio del catálogo no existe.");
}

export async function listServiceTypes(db: PrismaClient, clinicId: string, opts: { onlyActive?: boolean } = {}) {
  return db.serviceType.findMany({
    where: { clinicId, ...(opts.onlyActive ? { active: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { product: { select: { id: true, name: true, priceCents: true } }, _count: { select: { appointments: true } } },
  });
}

export async function createServiceType(db: PrismaClient, clinicId: string, input: ServiceTypeInput) {
  const dup = await db.serviceType.findFirst({ where: { clinicId, name: input.name } });
  if (dup) throw new DomainError("Ya existe un tipo de servicio con ese nombre.");
  await checkProduct(db, clinicId, input.productId);
  const last = await db.serviceType.aggregate({ where: { clinicId }, _max: { sortOrder: true } });
  return db.serviceType.create({
    data: {
      clinicId,
      name: input.name,
      area: input.area,
      defaultDurationMin: input.defaultDurationMin,
      color: input.color,
      productId: input.productId,
      active: input.active,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
  });
}

export async function updateServiceType(db: PrismaClient, clinicId: string, id: string, input: ServiceTypeInput) {
  const current = await db.serviceType.findFirst({ where: { id, clinicId } });
  if (!current) throw new DomainError("Ese tipo de servicio no existe.");
  const dup = await db.serviceType.findFirst({ where: { clinicId, name: input.name, NOT: { id } } });
  if (dup) throw new DomainError("Ya existe un tipo de servicio con ese nombre.");
  await checkProduct(db, clinicId, input.productId);
  return db.serviceType.update({
    where: { id },
    data: {
      name: input.name,
      area: input.area,
      defaultDurationMin: input.defaultDurationMin,
      color: input.color,
      productId: input.productId,
      active: input.active,
    },
  });
}

/** Mueve un tipo una posición arriba o abajo dentro de su clínica (renumera todo para evitar empates). */
export async function moveServiceType(db: PrismaClient, clinicId: string, id: string, direction: "up" | "down") {
  const all = await db.serviceType.findMany({ where: { clinicId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true } });
  const i = all.findIndex((t) => t.id === id);
  if (i === -1) throw new DomainError("Ese tipo de servicio no existe.");
  const j = direction === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= all.length) return;
  [all[i], all[j]] = [all[j], all[i]];
  await db.$transaction(all.map((t, idx) => db.serviceType.update({ where: { id: t.id }, data: { sortOrder: idx } })));
}

/** Borra solo si nunca se usó en un turno; si se usó, hay que desactivarlo. */
export async function deleteServiceType(db: PrismaClient, clinicId: string, id: string) {
  const t = await db.serviceType.findFirst({ where: { id, clinicId }, include: { _count: { select: { appointments: true, tickets: true } } } });
  if (!t) throw new DomainError("Ese tipo de servicio no existe.");
  if (t._count.appointments + t._count.tickets > 0) {
    throw new DomainError("Ya se usó en turnos, así que no se puede eliminar. Desactivalo y deja de aparecer al agendar.");
  }
  await db.serviceType.delete({ where: { id } });
}

/** Tipos por defecto de una clínica nueva (idempotente: no pisa nombres existentes). */
export const DEFAULT_SERVICE_TYPES: { name: string; area: string; min: number; color: string }[] = [
  { name: "Consulta general", area: "CONSULT", min: 30, color: "brand" },
  { name: "Control", area: "CONSULT", min: 20, color: "brand" },
  { name: "Vacunación", area: "VACCINATION", min: 15, color: "ok" },
  { name: "Cirugía", area: "SURGERY", min: 90, color: "danger" },
  { name: "Peluquería", area: "GROOMING", min: 60, color: "apricot" },
  { name: "Baño", area: "BATH", min: 45, color: "info" },
  { name: "Radiografía", area: "IMAGING", min: 30, color: "slate" },
  { name: "Ecografía", area: "IMAGING", min: 30, color: "slate" },
  { name: "Análisis de laboratorio", area: "LAB", min: 15, color: "warn" },
];

export async function ensureDefaultServiceTypes(db: PrismaClient, clinicId: string) {
  const existing = await db.serviceType.findMany({ where: { clinicId }, select: { name: true, sortOrder: true } });
  const names = new Set(existing.map((e) => e.name));
  let order = existing.reduce((m, e) => Math.max(m, e.sortOrder), -1) + 1;
  let created = 0;
  for (const t of DEFAULT_SERVICE_TYPES) {
    if (names.has(t.name)) continue;
    await db.serviceType.create({ data: { clinicId, name: t.name, area: t.area, defaultDurationMin: t.min, color: t.color, sortOrder: order++ } });
    created++;
  }
  return created;
}

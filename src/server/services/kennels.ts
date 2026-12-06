import type { PrismaClient } from "@prisma/client";
import { KENNEL_AREAS, KENNEL_SIZES } from "@/lib/constants";
import { DomainError } from "./events";

export interface KennelInput {
  name: string;
  area: string;
  size: string;
  active: boolean;
}

function check(input: KennelInput) {
  const name = input.name.trim();
  if (!name) throw new DomainError("Ingresá el nombre de la jaula.");
  if (name.length > 40) throw new DomainError("El nombre es muy largo (máximo 40 caracteres).");
  if (!(KENNEL_AREAS as readonly string[]).includes(input.area)) throw new DomainError("Elegí el área de la jaula.");
  if (!(KENNEL_SIZES as readonly string[]).includes(input.size)) throw new DomainError("Elegí el tamaño de la jaula.");
  return name;
}

export async function listKennels(db: PrismaClient, clinicId: string, opts: { onlyActive?: boolean } = {}) {
  return db.kennel.findMany({
    where: { clinicId, ...(opts.onlyActive ? { active: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { stays: true } } },
  });
}

export async function createKennel(db: PrismaClient, clinicId: string, input: KennelInput) {
  const name = check(input);
  if (await db.kennel.findFirst({ where: { clinicId, name } })) throw new DomainError("Ya existe una jaula con ese nombre.");
  const last = await db.kennel.aggregate({ where: { clinicId }, _max: { sortOrder: true } });
  return db.kennel.create({ data: { clinicId, name, area: input.area, size: input.size, active: input.active, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
}

export async function updateKennel(db: PrismaClient, clinicId: string, id: string, input: KennelInput) {
  const name = check(input);
  const current = await db.kennel.findFirst({ where: { id, clinicId } });
  if (!current) throw new DomainError("La jaula no existe.");
  if (await db.kennel.findFirst({ where: { clinicId, name, NOT: { id } } })) throw new DomainError("Ya existe una jaula con ese nombre.");
  if (!input.active) {
    const busy = await db.stay.findFirst({ where: { kennelId: id, clinicId, status: "ACTIVE" }, select: { id: true } });
    if (busy) throw new DomainError("Hay un paciente en esa jaula: no se puede desactivar hasta que salga.");
  }
  return db.kennel.update({ where: { id }, data: { name, area: input.area, size: input.size, active: input.active } });
}

/** Solo se elimina una jaula que nunca se usó; si tiene historia se desactiva. */
export async function deleteKennel(db: PrismaClient, clinicId: string, id: string) {
  const k = await db.kennel.findFirst({ where: { id, clinicId }, include: { _count: { select: { stays: true } } } });
  if (!k) throw new DomainError("La jaula no existe.");
  if (k._count.stays > 0) throw new DomainError("Esa jaula ya tuvo pacientes, así que no se puede eliminar. Desactivala para que no aparezca.");
  await db.kennel.delete({ where: { id } });
}

export async function moveKennel(db: PrismaClient, clinicId: string, id: string, direction: "up" | "down") {
  const all = await db.kennel.findMany({ where: { clinicId }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true } });
  const i = all.findIndex((k) => k.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= all.length) return;
  const ids = all.map((k) => k.id);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await db.$transaction(ids.map((kid, idx) => db.kennel.update({ where: { id: kid }, data: { sortOrder: idx } })));
}

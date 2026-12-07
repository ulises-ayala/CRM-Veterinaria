import type { Prisma, PrismaClient } from "@prisma/client";
import { DomainError } from "./events";
import { SEGMENT_COLORS } from "@/lib/constants";

export interface OwnerInput {
  firstName: string;
  lastName: string;
  dni: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  referredByName: string | null;
  referredByClinic: string | null;
  referredByPhone: string | null;
  referredByEmail: string | null;
}

export async function listOwners(db: PrismaClient, clinicId: string, q?: string, segmentId?: string) {
  const term = q?.trim();
  const where: Prisma.OwnerWhereInput = { clinicId };
  if (segmentId) where.segments = { some: { segmentId, segment: { clinicId } } };
  if (term) {
    where.OR = [
      { firstName: { contains: term, mode: "insensitive" as const } },
      { lastName: { contains: term, mode: "insensitive" as const } },
      { dni: { contains: term, mode: "insensitive" as const } },
      { phone: { contains: term, mode: "insensitive" as const } },
      { email: { contains: term, mode: "insensitive" as const } },
      { pets: { some: { pet: { name: { contains: term, mode: "insensitive" as const }, clinicId } } } },
    ];
  }
  const owners = await db.owner.findMany({
    where,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: {
      pets: { include: { pet: true }, orderBy: { isPrimary: "desc" } },
      segments: { include: { segment: true }, orderBy: { segment: { name: "asc" } } },
    },
  });
  // SQLite ordena por bytes ("Ríos" después de "Rodríguez"); reordenamos con reglas del español.
  return owners.sort((a, b) => byName.compare(a.lastName, b.lastName) || byName.compare(a.firstName, b.firstName));
}

/** Barrios y localidades ya cargados en la clínica (para sugerir al escribir), de la más usada a la menos. */
export async function listLocalities(db: PrismaClient, clinicId: string): Promise<string[]> {
  const rows = await db.owner.groupBy({ by: ["locality"], where: { clinicId, locality: { not: null } }, _count: { _all: true } });
  return rows
    .filter((r) => r.locality)
    .sort((a, b) => b._count._all - a._count._all || byName.compare(a.locality!, b.locality!))
    .map((r) => r.locality!);
}

const byName = new Intl.Collator("es", { sensitivity: "base" });

export async function getOwner(db: PrismaClient, clinicId: string, id: string) {
  return db.owner.findFirst({
    where: { id, clinicId },
    include: {
      segments: { include: { segment: true }, orderBy: { segment: { name: "asc" } } },
      pets: {
        orderBy: { isPrimary: "desc" },
        include: {
          pet: {
            include: {
              reminders: { where: { status: { in: ["PENDING", "NOTIFIED"] } }, orderBy: { dueDate: "asc" }, take: 1 },
            },
          },
        },
      },
    },
  });
}

async function assertEmailFree(db: PrismaClient, clinicId: string, email: string | null, exceptId?: string) {
  if (!email) return;
  const dup = await db.owner.findFirst({ where: { clinicId, email, ...(exceptId ? { NOT: { id: exceptId } } : {}) } });
  if (dup) throw new DomainError("Ya hay un dueño registrado con ese email.");
}

async function assertSegmentsInClinic(db: PrismaClient | Prisma.TransactionClient, clinicId: string, segmentIds: string[]) {
  if (segmentIds.length === 0) return;
  const n = await db.clientSegment.count({ where: { clinicId, id: { in: segmentIds } } });
  if (n !== new Set(segmentIds).size) throw new DomainError("Alguno de los segmentos no existe.");
}

export async function createOwner(db: PrismaClient, clinicId: string, input: OwnerInput, segmentIds: string[] = []) {
  await assertEmailFree(db, clinicId, input.email);
  const ids = [...new Set(segmentIds)];
  await assertSegmentsInClinic(db, clinicId, ids);
  return db.owner.create({ data: { ...input, clinicId, segments: { create: ids.map((segmentId) => ({ segmentId })) } } });
}

/** `segmentIds` undefined = no tocar los segmentos; array = reemplazarlos. */
export async function updateOwner(db: PrismaClient, clinicId: string, id: string, input: OwnerInput, segmentIds?: string[]) {
  const existing = await db.owner.findFirst({ where: { id, clinicId } });
  if (!existing) throw new DomainError("El dueño no existe.");
  await assertEmailFree(db, clinicId, input.email, id);
  const ids = segmentIds ? [...new Set(segmentIds)] : undefined;
  if (ids) await assertSegmentsInClinic(db, clinicId, ids);
  return db.$transaction(async (tx) => {
    if (ids) {
      await tx.ownerSegment.deleteMany({ where: { ownerId: id } });
      if (ids.length) await tx.ownerSegment.createMany({ data: ids.map((segmentId) => ({ ownerId: id, segmentId })) });
    }
    return tx.owner.update({ where: { id }, data: input });
  });
}

// ── Segmentos de clientes ────────────────────────────────────────────────────────────────────────

export async function listSegments(db: PrismaClient, clinicId: string) {
  const rows = await db.clientSegment.findMany({ where: { clinicId }, orderBy: { name: "asc" }, include: { _count: { select: { owners: true } } } });
  return rows.map((r) => ({ id: r.id, name: r.name, color: r.color, owners: r._count.owners }));
}

export async function createSegment(db: PrismaClient, clinicId: string, name: string, color: string) {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 30) throw new DomainError("El segmento necesita entre 2 y 30 caracteres.");
  if (!(SEGMENT_COLORS as readonly string[]).includes(color)) throw new DomainError("Elegí un color de la lista.");
  const all = await db.clientSegment.findMany({ where: { clinicId }, select: { name: true } });
  if (all.some((x) => x.name.toLowerCase() === clean.toLowerCase())) throw new DomainError("Ya existe un segmento con ese nombre.");
  return db.clientSegment.create({ data: { clinicId, name: clean, color } });
}

export async function deleteSegment(db: PrismaClient, clinicId: string, id: string) {
  const seg = await db.clientSegment.findFirst({ where: { id, clinicId } });
  if (!seg) throw new DomainError("El segmento no existe.");
  await db.clientSegment.delete({ where: { id } });
}

export async function deleteOwner(db: PrismaClient, clinicId: string, id: string) {
  const existing = await db.owner.findFirst({ where: { id, clinicId } });
  if (!existing) throw new DomainError("El dueño no existe.");
  await db.owner.delete({ where: { id } });
}

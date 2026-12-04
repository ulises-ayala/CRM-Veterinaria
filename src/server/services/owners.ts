import type { Prisma, PrismaClient } from "@prisma/client";
import { DomainError } from "./events";

export interface OwnerInput {
  firstName: string;
  lastName: string;
  dni: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

export async function listOwners(db: PrismaClient, clinicId: string, q?: string) {
  const term = q?.trim();
  const where: Prisma.OwnerWhereInput = { clinicId };
  if (term) {
    where.OR = [
      { firstName: { contains: term } },
      { lastName: { contains: term } },
      { dni: { contains: term } },
      { phone: { contains: term } },
      { email: { contains: term } },
      { pets: { some: { pet: { name: { contains: term }, clinicId } } } },
    ];
  }
  const owners = await db.owner.findMany({
    where,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: { pets: { include: { pet: true }, orderBy: { isPrimary: "desc" } } },
  });
  // SQLite ordena por bytes ("Ríos" después de "Rodríguez"); reordenamos con reglas del español.
  return owners.sort((a, b) => byName.compare(a.lastName, b.lastName) || byName.compare(a.firstName, b.firstName));
}

const byName = new Intl.Collator("es", { sensitivity: "base" });

export async function getOwner(db: PrismaClient, clinicId: string, id: string) {
  return db.owner.findFirst({
    where: { id, clinicId },
    include: {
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

export async function createOwner(db: PrismaClient, clinicId: string, input: OwnerInput) {
  await assertEmailFree(db, clinicId, input.email);
  return db.owner.create({ data: { ...input, clinicId } });
}

export async function updateOwner(db: PrismaClient, clinicId: string, id: string, input: OwnerInput) {
  const existing = await db.owner.findFirst({ where: { id, clinicId } });
  if (!existing) throw new DomainError("El dueño no existe.");
  await assertEmailFree(db, clinicId, input.email, id);
  return db.owner.update({ where: { id }, data: input });
}

export async function deleteOwner(db: PrismaClient, clinicId: string, id: string) {
  const existing = await db.owner.findFirst({ where: { id, clinicId } });
  if (!existing) throw new DomainError("El dueño no existe.");
  await db.owner.delete({ where: { id } });
}

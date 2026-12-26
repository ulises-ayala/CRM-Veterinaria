import bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import type { StaffCreateInput } from "@/lib/settings-schemas";
import { DomainError } from "./events";

export async function listStaff(db: PrismaClient, clinicId: string) {
  return db.staffUser.findMany({
    where: { clinicId },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, license: true, createdAt: true },
  });
}

export async function createStaff(db: PrismaClient, clinicId: string, input: StaffCreateInput) {
  const dup = await db.staffUser.findFirst({ where: { clinicId, email: input.email } });
  if (dup) throw new DomainError("Ya hay alguien del equipo con ese email.");
  const passwordHash = await bcrypt.hash(input.password, 10);
  const u = await db.staffUser.create({ data: { clinicId, name: input.name, email: input.email, role: input.role, passwordHash } });
  return { id: u.id, name: u.name };
}

async function adminCount(db: PrismaClient, clinicId: string) {
  return db.staffUser.count({ where: { clinicId, role: "ADMIN" } });
}

/** No deja a la clínica sin ADMIN: el último administrador no puede bajar de rol. */
export async function changeStaffRole(db: PrismaClient, clinicId: string, id: string, role: string) {
  const user = await db.staffUser.findFirst({ where: { id, clinicId } });
  if (!user) throw new DomainError("Esa persona no existe.");
  if (user.role === "ADMIN" && role !== "ADMIN" && (await adminCount(db, clinicId)) <= 1) {
    throw new DomainError("Tiene que quedar al menos una persona con rol de administración.");
  }
  return db.staffUser.update({ where: { id }, data: { role } });
}

export async function resetStaffPassword(db: PrismaClient, clinicId: string, id: string, password: string) {
  const user = await db.staffUser.findFirst({ where: { id, clinicId } });
  if (!user) throw new DomainError("Esa persona no existe.");
  await db.staffUser.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 10) } });
  return { name: user.name };
}

/** Matrícula profesional; los documentos ya emitidos conservan la que tenían. */
export async function setStaffLicense(db: PrismaClient, clinicId: string, id: string, license: string | null) {
  const user = await db.staffUser.findFirst({ where: { id, clinicId } });
  if (!user) throw new DomainError("Esa persona no existe.");
  await db.staffUser.update({ where: { id }, data: { license } });
  return { name: user.name };
}

/** Elimina a alguien del equipo. Nunca a uno mismo ni al último ADMIN. Sus eventos quedan sin autor (SetNull). */
export async function deleteStaff(db: PrismaClient, clinicId: string, actorId: string, id: string) {
  if (id === actorId) throw new DomainError("No podés eliminar tu propia cuenta.");
  const user = await db.staffUser.findFirst({ where: { id, clinicId } });
  if (!user) throw new DomainError("Esa persona no existe.");
  if (user.role === "ADMIN" && (await adminCount(db, clinicId)) <= 1) {
    throw new DomainError("Tiene que quedar al menos una persona con rol de administración.");
  }
  await db.staffUser.delete({ where: { id } });
  return { name: user.name };
}

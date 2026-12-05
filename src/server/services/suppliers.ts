import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./events";

export interface SupplierInput {
  clinicId: string;
  name: string;
  taxId?: string | null;
  contact?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  active?: boolean;
}

function clean(i: SupplierInput) {
  const name = i.name.trim();
  if (!name) throw new DomainError("Ingresá el nombre del proveedor.");
  const t = (v?: string | null) => v?.trim() || null;
  return { name, taxId: t(i.taxId), contact: t(i.contact), phone: t(i.phone), email: t(i.email), address: t(i.address), notes: t(i.notes), active: i.active ?? true };
}

async function assertUniqueName(db: PrismaClient, clinicId: string, name: string, exceptId?: string) {
  const dup = await db.supplier.findFirst({ where: { clinicId, name, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { id: true } });
  if (dup) throw new DomainError("Ya tenés un proveedor con ese nombre.");
}

export async function createSupplier(db: PrismaClient, input: SupplierInput) {
  const data = clean(input);
  await assertUniqueName(db, input.clinicId, data.name);
  return db.supplier.create({ data: { clinicId: input.clinicId, ...data } });
}

export async function updateSupplier(db: PrismaClient, id: string, input: SupplierInput) {
  const existing = await db.supplier.findFirst({ where: { id, clinicId: input.clinicId } });
  if (!existing) throw new DomainError("El proveedor no existe.");
  const data = clean(input);
  await assertUniqueName(db, input.clinicId, data.name, id);
  return db.supplier.update({ where: { id }, data });
}

/** Con compras o productos asociados solo se puede desactivar; sin historia, se borra. */
export async function deleteSupplier(db: PrismaClient, clinicId: string, id: string): Promise<{ deleted: boolean }> {
  const s = await db.supplier.findFirst({ where: { id, clinicId }, include: { _count: { select: { purchases: true, products: true } } } });
  if (!s) throw new DomainError("El proveedor no existe.");
  if (s._count.purchases > 0) {
    await db.supplier.update({ where: { id }, data: { active: false } });
    return { deleted: false };
  }
  await db.supplier.delete({ where: { id } });
  return { deleted: true };
}

export async function listSuppliers(db: PrismaClient, clinicId: string, opts: { includeInactive?: boolean } = {}) {
  const suppliers = await db.supplier.findMany({
    where: { clinicId, ...(opts.includeInactive ? {} : { active: true }) },
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true, purchases: true } } },
  });
  const debt = await db.purchase.groupBy({ by: ["supplierId"], where: { clinicId, balanceCents: { gt: 0 } }, _sum: { balanceCents: true } });
  const debtBy = new Map(debt.map((d) => [d.supplierId, d._sum.balanceCents ?? 0]));
  return suppliers.map((s) => ({ ...s, debtCents: debtBy.get(s.id) ?? 0 }));
}

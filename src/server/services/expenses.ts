import type { Expense, Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_TIMEZONE, EXPENSE_CATEGORIES, MAX_EXPENSE_CENTS, PAYMENT_METHODS } from "@/lib/constants";
import { dayRange, toLocalDateInput } from "@/lib/dates";
import type { DateRange } from "@/lib/periods";
import { DomainError } from "./events";

export interface ExpenseInput {
  clinicId: string;
  amountCents: number;
  category: string;
  method: string;
  description?: string | null;
  paidAt: Date;
  supplierId?: string | null;
  createdById?: string | null;
}

async function validate(db: PrismaClient | Prisma.TransactionClient, input: ExpenseInput, timeZone: string) {
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) throw new DomainError("El monto tiene que ser mayor a cero.");
  if (input.amountCents > MAX_EXPENSE_CENTS) throw new DomainError("El monto es demasiado grande. Revisá los ceros.");
  if (!(EXPENSE_CATEGORIES as readonly string[]).includes(input.category)) throw new DomainError("Elegí el concepto del egreso.");
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.method)) throw new DomainError("Elegí un medio de pago válido.");
  if (Number.isNaN(input.paidAt.getTime())) throw new DomainError("La fecha del egreso no es válida.");
  const endOfToday = dayRange(new Date(`${toLocalDateInput(new Date(), timeZone)}T12:00:00Z`), timeZone).end;
  if (input.paidAt.getTime() > endOfToday.getTime()) throw new DomainError("No se pueden registrar egresos con fecha futura.");
  const description = input.description?.trim() || null;
  if (description && description.length > 300) throw new DomainError("La descripción es muy larga (máximo 300 caracteres).");
  const supplierId = input.supplierId || null;
  if (supplierId) {
    const s = await db.supplier.findFirst({ where: { id: supplierId, clinicId: input.clinicId }, select: { id: true } });
    if (!s) throw new DomainError("El proveedor no existe.");
  }
  return { description, supplierId };
}

/** Registra un egreso suelto (alquiler, sueldos, insumos…). Los pagos a proveedores van por `accounts.paySupplierAccount`. */
export async function createExpense(db: PrismaClient, input: ExpenseInput, timeZone = DEFAULT_TIMEZONE): Promise<Expense> {
  if (input.category === "SUPPLIER") throw new DomainError("Los pagos a proveedores se registran desde su cuenta corriente o al cargar la compra.");
  const v = await validate(db, input, timeZone);
  return db.expense.create({
    data: {
      clinicId: input.clinicId,
      amountCents: input.amountCents,
      category: input.category,
      method: input.method,
      description: v.description,
      paidAt: input.paidAt,
      supplierId: v.supplierId,
      createdById: input.createdById ?? null,
    },
  });
}

export async function getExpense(db: PrismaClient, clinicId: string, id: string) {
  return db.expense.findFirst({ where: { id, clinicId } });
}

/** Un egreso ligado a una compra (pago a proveedor) no se edita: cambiaría la deuda. Se anula y se vuelve a cargar. */
export async function updateExpense(db: PrismaClient, id: string, input: ExpenseInput, timeZone = DEFAULT_TIMEZONE): Promise<Expense> {
  const existing = await getExpense(db, input.clinicId, id);
  if (!existing) throw new DomainError("El egreso no existe.");
  if (existing.purchaseId || existing.category === "SUPPLIER") throw new DomainError("Este egreso es un pago a un proveedor: se corrige desde su cuenta corriente.");
  if (input.category === "SUPPLIER") throw new DomainError("Elegí un concepto distinto de proveedores.");
  const v = await validate(db, input, timeZone);
  return db.expense.update({
    where: { id },
    data: { amountCents: input.amountCents, category: input.category, method: input.method, description: v.description, paidAt: input.paidAt, supplierId: v.supplierId },
  });
}

/** Elimina un egreso. Si pagaba una compra, la deuda con el proveedor vuelve a subir en ese monto. */
export async function deleteExpense(db: PrismaClient, clinicId: string, id: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const existing = await tx.expense.findFirst({ where: { id, clinicId } });
    if (!existing) throw new DomainError("El egreso no existe.");
    if (existing.purchaseId) {
      const p = await tx.purchase.findFirst({ where: { id: existing.purchaseId, clinicId } });
      if (p) await tx.purchase.update({ where: { id: p.id }, data: { paidCents: { decrement: existing.amountCents }, balanceCents: { increment: existing.amountCents } } });
    }
    await tx.expense.delete({ where: { id } });
  });
}

export interface ExpenseFilters {
  range?: DateRange;
  category?: string;
  /** Solo estos conceptos (para quien no administra). */
  onlyCategories?: readonly string[];
  method?: string;
  supplierId?: string;
  q?: string;
  limit?: number;
  timeZone?: string;
}

export function expenseWhere(clinicId: string, f: ExpenseFilters): Prisma.ExpenseWhereInput {
  const tz = f.timeZone ?? DEFAULT_TIMEZONE;
  const where: Prisma.ExpenseWhereInput = { clinicId };
  if (f.range) where.paidAt = { gte: dayRange(f.range.from, tz).start, lt: dayRange(f.range.to, tz).end };
  if (f.onlyCategories) where.category = { in: [...f.onlyCategories] };
  if (f.category && (EXPENSE_CATEGORIES as readonly string[]).includes(f.category)) {
    if (f.onlyCategories && !f.onlyCategories.includes(f.category)) where.category = { in: [] };
    else where.category = f.category;
  }
  if (f.method && (PAYMENT_METHODS as readonly string[]).includes(f.method)) where.method = f.method;
  if (f.supplierId) where.supplierId = f.supplierId;
  const q = f.q?.trim();
  if (q) {
    where.AND = q
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 4)
      .map((t) => ({ OR: [{ description: { contains: t, mode: "insensitive" as const } }, { supplier: { name: { contains: t, mode: "insensitive" as const } } }] }));
  }
  return where;
}

export async function listExpenses(db: PrismaClient, clinicId: string, f: ExpenseFilters = {}) {
  const where = expenseWhere(clinicId, f);
  const limit = Math.min(Math.max(f.limit ?? 400, 1), 1000);
  const [items, agg] = await Promise.all([
    db.expense.findMany({
      where,
      orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: { supplier: { select: { id: true, name: true } }, purchase: { select: { id: true, number: true } }, createdBy: { select: { name: true } } },
    }),
    db.expense.aggregate({ where, _sum: { amountCents: true }, _count: true }),
  ]);
  return { items, totalCents: agg._sum.amountCents ?? 0, count: agg._count, truncated: agg._count > items.length };
}

/** Proveedores para el selector del egreso. */
export async function listSupplierOptions(db: PrismaClient, clinicId: string) {
  return db.supplier.findMany({ where: { clinicId, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}

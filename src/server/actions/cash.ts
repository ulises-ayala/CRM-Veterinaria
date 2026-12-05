"use server";

import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { closureSchema, expenseSchema, paymentLinesSchema, supplierPaymentSchema } from "@/lib/cash-schemas";
import { FRONTDESK_EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatARS, parseAmountToCents } from "@/lib/money";
import { resolvePaidAt } from "@/server/services/payments";
import { createExpense, deleteExpense, getExpense, updateExpense } from "@/server/services/expenses";
import { payOwnerAccount, paySupplierAccount } from "@/server/services/accounts";
import { closeCash } from "@/server/services/cash";
import { DomainError } from "@/server/services/events";
import { ForbiddenError } from "@/server/auth/staff";
import { formObject, run } from "./util";

/**
 * Permisos de la caja (el clinicId siempre sale de la sesión):
 * - Egreso nuevo: todos los roles, pero quien no administra solo elige gastos chicos del día a día y de hoy.
 * - Editar/borrar egresos, pagar a proveedores: `finance` (ADMIN).
 * - Pago a cuenta de un cliente y cierre de caja: todos (es trabajo de mostrador).
 */

export async function createExpenseAction(fd: FormData) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    const i = expenseSchema.parse(formObject(fd));
    const admin = can(user.role, "finance");
    if (!admin && !FRONTDESK_EXPENSE_CATEGORIES.includes(i.category as never)) throw new ForbiddenError();
    const paidAt = resolvePaidAt(i.date, clinic.timezone);
    if (!paidAt) throw new DomainError("La fecha del egreso no es válida.");
    if (!admin && paidAt.getTime() < Date.now() - 36 * 3600_000) throw new DomainError("Los egresos de días anteriores los carga la administración.");
    const e = await createExpense(db, { clinicId, amountCents: i.amount, category: i.category, method: i.method, description: i.description, paidAt, supplierId: i.supplierId, createdById: user.id }, clinic.timezone);
    return { amountLabel: formatARS(e.amountCents) };
  });
}

export async function updateExpenseAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId, clinic } = await requirePermission("finance");
    const i = expenseSchema.parse(formObject(fd));
    const existing = await getExpense(db, clinicId, id);
    if (!existing) throw new DomainError("El egreso no existe.");
    const paidAt = resolvePaidAt(i.date, clinic.timezone, { existing: existing.paidAt });
    if (!paidAt) throw new DomainError("La fecha del egreso no es válida.");
    const e = await updateExpense(db, id, { clinicId, amountCents: i.amount, category: i.category, method: i.method, description: i.description, paidAt, supplierId: i.supplierId }, clinic.timezone);
    return { amountLabel: formatARS(e.amountCents) };
  });
}

export async function deleteExpenseAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("finance");
    await deleteExpense(db, clinicId, id);
    return {};
  });
}

/** Pago a cuenta de un cliente: se reparte entre sus ventas con deuda, de la más vieja a la más nueva. */
export async function payOwnerAccountAction(ownerId: string, raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const payments = paymentLinesSchema.parse(raw);
    const r = await payOwnerAccount(db, { clinicId, ownerId, payments, createdById: user.id });
    return { paidLabel: formatARS(r.paidCents), remainingCents: r.remainingCents, remainingLabel: formatARS(r.remainingCents), settledCount: r.allocations.filter((a) => a.settled).length, salesCount: r.allocations.length };
  });
}

export async function paySupplierAction(raw: unknown) {
  return run(async () => {
    const { clinicId, user } = await requirePermission("finance");
    const v = supplierPaymentSchema.parse(raw);
    const r = await paySupplierAccount(db, { clinicId, supplierId: v.supplierId, purchaseId: v.purchaseId ?? null, payments: v.payments, note: v.note, createdById: user.id });
    return { paidLabel: formatARS(r.paidCents), remainingCents: r.remainingCents, remainingLabel: formatARS(r.remainingCents), purchasesCount: r.allocations.length };
  });
}

export async function closeCashAction(fd: FormData) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    const raw = formObject(fd);
    const v = closureSchema.parse({ counted: String(raw.counted ?? "").trim() || "", opening: raw.opening, note: raw.note });
    let opening: number | null = null;
    if (v.opening && v.opening.trim()) {
      opening = parseAmountToCents(v.opening);
      if (opening === null) throw new DomainError("El fondo inicial no es válido.");
    }
    const c = await closeCash(db, { clinicId, countedCents: v.counted, openingCents: opening, note: v.note, closedById: user.id, timeZone: clinic.timezone });
    return { differenceCents: c.differenceCents, differenceLabel: formatARS(Math.abs(c.differenceCents)), expectedLabel: formatARS(c.expectedCents) };
  });
}

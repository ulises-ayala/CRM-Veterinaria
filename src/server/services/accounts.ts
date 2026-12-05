import type { PrismaClient } from "@prisma/client";
import { PAYMENT_METHODS } from "@/lib/constants";
import { diffInDays, toDateOnly } from "@/lib/dates";
import { fullName } from "@/lib/format";
import {
  ageDebts,
  allocateFifo,
  buildLedger,
  splitLinesByAllocation,
  type AgingTotals,
  type LedgerEntry,
  type LedgerRow,
  type MethodLine,
} from "@/lib/account-math";
import { formatSaleNumber } from "@/lib/sales-math";
import { MAX_PAYMENT_CENTS } from "./payments";
import { DomainError } from "./events";
import { paySaleBalanceTx } from "./sales";
import { purchaseExpenseDescription } from "./purchases";

function checkLines(payments: MethodLine[], max: number, what: string) {
  const lines = payments.filter((p) => p.amountCents !== 0);
  for (const p of lines) {
    if (!(PAYMENT_METHODS as readonly string[]).includes(p.method)) throw new DomainError("Elegí un medio de pago válido.");
    if (!Number.isSafeInteger(p.amountCents) || p.amountCents <= 0) throw new DomainError("Los montos tienen que ser mayores a cero.");
  }
  const total = lines.reduce((n, p) => n + p.amountCents, 0);
  if (total <= 0) throw new DomainError("Ingresá cuánto se paga.");
  if (total > MAX_PAYMENT_CENTS) throw new DomainError("El monto es demasiado grande. Revisá los ceros.");
  if (total > max) throw new DomainError(`El pago supera ${what}.`);
  return { lines, total };
}

const saleDay = (s: { completedAt: Date | null; createdAt: Date }, tz: string) => toDateOnly(s.completedAt ?? s.createdAt, tz);

// ───────────────────────── Clientes ─────────────────────────

export interface OwnerLedgerEntry extends LedgerEntry {
  /** SALE = venta a cuenta · PAYMENT = pago · ADJUSTMENT = diferencia histórica (cobro borrado a mano). */
  type: "SALE" | "PAYMENT" | "ADJUSTMENT";
  saleId: string | null;
  saleNumber: number | null;
  method: string | null;
  label: string;
}

export interface OpenSale {
  saleId: string;
  number: number;
  date: Date;
  days: number;
  totalCents: number;
  balanceCents: number;
}

/** Deuda total de un dueño (suma del saldo de sus ventas vigentes). */
export async function ownerBalance(db: PrismaClient, clinicId: string, ownerId: string): Promise<number> {
  const agg = await db.sale.aggregate({ where: { clinicId, ownerId, status: "COMPLETED", balanceCents: { gt: 0 } }, _sum: { balanceCents: true } });
  return agg._sum.balanceCents ?? 0;
}

/**
 * Cuenta corriente de un dueño: débitos = lo que cada venta dejó a cuenta (total - cobrado en el momento);
 * créditos = cobros posteriores del saldo. Al final, el saldo es la suma de `balanceCents` de sus ventas.
 */
export async function ownerAccount(db: PrismaClient, clinicId: string, ownerId: string, timeZone: string, now = new Date()) {
  const owner = await db.owner.findFirst({ where: { id: ownerId, clinicId }, select: { id: true, firstName: true, lastName: true, phone: true, email: true, dni: true, address: true } });
  if (!owner) return null;
  const sales = await db.sale.findMany({
    where: { clinicId, ownerId, status: "COMPLETED" },
    orderBy: [{ completedAt: "asc" }, { number: "asc" }],
    include: { payments: { orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }], select: { id: true, amountCents: true, paidAt: true, method: true } } },
  });
  const today = toDateOnly(now, timeZone);
  const entries: OwnerLedgerEntry[] = [];
  const open: OpenSale[] = [];
  for (const s of sales) {
    const at = s.completedAt ?? s.createdAt;
    const initial = s.payments.filter((p) => p.paidAt.getTime() <= at.getTime()).reduce((n, p) => n + p.amountCents, 0);
    const debit = s.totalCents - initial;
    const later = s.payments.filter((p) => p.paidAt.getTime() > at.getTime());
    if (debit > 0 || later.length > 0) {
      entries.push({ id: `s:${s.id}`, date: saleDay(s, timeZone), kind: "DEBIT", amountCents: Math.max(debit, 0), type: "SALE", saleId: s.id, saleNumber: s.number, method: null, label: `Venta ${formatSaleNumber(s.number)} a cuenta` });
    }
    for (const p of later) {
      entries.push({ id: `p:${p.id}`, date: toDateOnly(p.paidAt, timeZone), kind: "CREDIT", amountCents: p.amountCents, type: "PAYMENT", saleId: s.id, saleNumber: s.number, method: p.method, label: `Pago de la venta ${formatSaleNumber(s.number)}` });
    }
    if (s.balanceCents > 0) open.push({ saleId: s.id, number: s.number, date: saleDay(s, timeZone), days: Math.max(diffInDays(today, saleDay(s, timeZone)), 0), totalCents: s.totalCents, balanceCents: s.balanceCents });
  }
  const balanceCents = sales.reduce((n, s) => n + s.balanceCents, 0);
  const ledgerEnd = entries.reduce((n, e) => n + (e.kind === "DEBIT" ? e.amountCents : -e.amountCents), 0);
  if (ledgerEnd !== balanceCents) {
    const diff = balanceCents - ledgerEnd;
    entries.push({ id: "adj", date: today, kind: diff > 0 ? "DEBIT" : "CREDIT", amountCents: Math.abs(diff), type: "ADJUSTMENT", saleId: null, saleNumber: null, method: null, label: "Ajuste (un cobro se corrigió a mano)" });
  }
  const ledger: LedgerRow<OwnerLedgerEntry>[] = buildLedger(entries);
  const totalDebit = entries.filter((e) => e.kind === "DEBIT").reduce((n, e) => n + e.amountCents, 0);
  const totalCredit = entries.filter((e) => e.kind === "CREDIT").reduce((n, e) => n + e.amountCents, 0);
  const aging: AgingTotals = ageDebts(open.map((o) => ({ amountCents: o.balanceCents, days: o.days })));
  return { owner, balanceCents, ledger, open, aging, totalDebitCents: totalDebit, totalCreditCents: totalCredit, oldestDays: open.length ? Math.max(...open.map((o) => o.days)) : null };
}

export interface DebtorRow {
  ownerId: string;
  name: string;
  phone: string | null;
  firstName: string;
  balanceCents: number;
  salesCount: number;
  oldestDays: number;
  aging: AgingTotals;
}

/** Ranking de deudores: dueños con saldo, de mayor a menor, con la antigüedad de su deuda más vieja. */
export async function debtors(db: PrismaClient, clinicId: string, timeZone: string, now = new Date()) {
  const sales = await db.sale.findMany({
    where: { clinicId, status: "COMPLETED", balanceCents: { gt: 0 }, ownerId: { not: null } },
    select: { ownerId: true, balanceCents: true, completedAt: true, createdAt: true },
  });
  const today = toDateOnly(now, timeZone);
  const byOwner = new Map<string, { amountCents: number; days: number }[]>();
  for (const s of sales) {
    const list = byOwner.get(s.ownerId!) ?? [];
    list.push({ amountCents: s.balanceCents, days: Math.max(diffInDays(today, saleDay(s, timeZone)), 0) });
    byOwner.set(s.ownerId!, list);
  }
  const owners = byOwner.size
    ? await db.owner.findMany({ where: { clinicId, id: { in: [...byOwner.keys()] } }, select: { id: true, firstName: true, lastName: true, phone: true } })
    : [];
  const rows: DebtorRow[] = owners
    .map((o) => {
      const debts = byOwner.get(o.id)!;
      return {
        ownerId: o.id,
        name: fullName(o),
        firstName: o.firstName,
        phone: o.phone,
        balanceCents: debts.reduce((n, d) => n + d.amountCents, 0),
        salesCount: debts.length,
        oldestDays: Math.max(...debts.map((d) => d.days)),
        aging: ageDebts(debts),
      };
    })
    .sort((a, b) => b.balanceCents - a.balanceCents || b.oldestDays - a.oldestDays);
  const aging = ageDebts(sales.map((s) => ({ amountCents: s.balanceCents, days: Math.max(diffInDays(today, saleDay(s, timeZone)), 0) })));
  return { rows, totalCents: rows.reduce((n, r) => n + r.balanceCents, 0), aging };
}

export interface OwnerPaymentResult {
  paidCents: number;
  remainingCents: number;
  allocations: { saleId: string; number: number; amountCents: number; settled: boolean }[];
}

/**
 * Pago a cuenta de un dueño: reparte lo que paga entre sus ventas con saldo, de la más vieja a la más nueva (FIFO).
 * Cada reparto es un `paySaleBalance` (mismos Payment, por categoría), así Cobros y Análisis cierran igual que si se
 * hubiera cobrado venta por venta. No acepta pagar de más (no hay saldo a favor).
 */
export async function payOwnerAccount(
  db: PrismaClient,
  input: { clinicId: string; ownerId: string; payments: MethodLine[]; createdById?: string | null; at?: Date },
): Promise<OwnerPaymentResult> {
  return db.$transaction(async (tx) => {
    const owner = await tx.owner.findFirst({ where: { id: input.ownerId, clinicId: input.clinicId }, select: { id: true } });
    if (!owner) throw new DomainError("El dueño no existe.");
    const sales = await tx.sale.findMany({
      where: { clinicId: input.clinicId, ownerId: input.ownerId, status: "COMPLETED", balanceCents: { gt: 0 } },
      orderBy: [{ completedAt: "asc" }, { number: "asc" }],
      select: { id: true, number: true, balanceCents: true },
    });
    const debt = sales.reduce((n, s) => n + s.balanceCents, 0);
    if (debt <= 0) throw new DomainError("Este cliente no tiene deuda.");
    const { lines, total } = checkLines(input.payments, debt, "la deuda del cliente");
    const { allocations } = allocateFifo(sales.map((s) => s.balanceCents), total);
    const split = splitLinesByAllocation(lines, allocations);
    const result: OwnerPaymentResult["allocations"] = [];
    for (let i = 0; i < sales.length; i++) {
      if (allocations[i] <= 0) continue;
      const updated = await paySaleBalanceTx(tx, { clinicId: input.clinicId, saleId: sales[i].id, payments: split[i], createdById: input.createdById, at: input.at });
      result.push({ saleId: sales[i].id, number: sales[i].number, amountCents: allocations[i], settled: updated.balanceCents === 0 });
    }
    return { paidCents: total, remainingCents: debt - total, allocations: result };
  });
}

// ───────────────────────── Proveedores ─────────────────────────

export interface SupplierLedgerEntry extends LedgerEntry {
  type: "PURCHASE" | "PAYMENT" | "ADJUSTMENT";
  purchaseId: string | null;
  purchaseNumber: number | null;
  expenseId: string | null;
  method: string | null;
  label: string;
}

/** Cuenta corriente de un proveedor: compras (débito) y pagos (crédito, son egresos). Saldo = deuda con el proveedor. */
export async function supplierAccount(db: PrismaClient, clinicId: string, supplierId: string, timeZone: string, now = new Date()) {
  const supplier = await db.supplier.findFirst({ where: { id: supplierId, clinicId }, select: { id: true, name: true, taxId: true, contact: true, phone: true, email: true } });
  if (!supplier) return null;
  const [purchases, expenses] = await Promise.all([
    db.purchase.findMany({ where: { clinicId, supplierId }, orderBy: [{ invoiceDate: "asc" }, { number: "asc" }] }),
    db.expense.findMany({ where: { clinicId, supplierId, purchaseId: { not: null } }, orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }], include: { purchase: { select: { number: true } } } }),
  ]);
  const today = toDateOnly(now, timeZone);
  const entries: SupplierLedgerEntry[] = [];
  const open: { purchaseId: string; number: number; invoiceNumber: string | null; date: Date; days: number; totalCents: number; balanceCents: number }[] = [];
  for (const p of purchases) {
    entries.push({ id: `c:${p.id}`, date: p.invoiceDate, kind: "DEBIT", amountCents: p.totalCents, type: "PURCHASE", purchaseId: p.id, purchaseNumber: p.number, expenseId: null, method: null, label: `Compra N° ${p.number}${p.invoiceNumber ? ` · Factura ${p.invoiceNumber}` : ""}` });
    if (p.balanceCents > 0) open.push({ purchaseId: p.id, number: p.number, invoiceNumber: p.invoiceNumber, date: p.invoiceDate, days: Math.max(diffInDays(today, p.invoiceDate), 0), totalCents: p.totalCents, balanceCents: p.balanceCents });
  }
  for (const e of expenses) {
    entries.push({ id: `e:${e.id}`, date: toDateOnly(e.paidAt, timeZone), kind: "CREDIT", amountCents: e.amountCents, type: "PAYMENT", purchaseId: e.purchaseId, purchaseNumber: e.purchase?.number ?? null, expenseId: e.id, method: e.method, label: `Pago${e.purchase ? ` de la compra N° ${e.purchase.number}` : ""}` });
  }
  const balanceCents = purchases.reduce((n, p) => n + p.balanceCents, 0);
  const ledgerEnd = entries.reduce((n, e) => n + (e.kind === "DEBIT" ? e.amountCents : -e.amountCents), 0);
  if (ledgerEnd !== balanceCents) {
    const diff = balanceCents - ledgerEnd;
    entries.push({ id: "adj", date: today, kind: diff > 0 ? "DEBIT" : "CREDIT", amountCents: Math.abs(diff), type: "ADJUSTMENT", purchaseId: null, purchaseNumber: null, expenseId: null, method: null, label: "Ajuste de saldo" });
  }
  const ledger = buildLedger(entries);
  return {
    supplier,
    balanceCents,
    ledger,
    open,
    aging: ageDebts(open.map((o) => ({ amountCents: o.balanceCents, days: o.days }))),
    totalPurchasedCents: purchases.reduce((n, p) => n + p.totalCents, 0),
    totalPaidCents: expenses.reduce((n, e) => n + e.amountCents, 0),
    oldestDays: open.length ? Math.max(...open.map((o) => o.days)) : null,
  };
}

export interface SupplierDebtRow {
  supplierId: string;
  name: string;
  phone: string | null;
  balanceCents: number;
  purchasesCount: number;
  oldestDays: number;
  aging: AgingTotals;
}

/** Proveedores a los que se les debe, de mayor a menor deuda. */
export async function supplierDebts(db: PrismaClient, clinicId: string, timeZone: string, now = new Date()) {
  const purchases = await db.purchase.findMany({ where: { clinicId, balanceCents: { gt: 0 } }, select: { supplierId: true, balanceCents: true, invoiceDate: true } });
  const today = toDateOnly(now, timeZone);
  const by = new Map<string, { amountCents: number; days: number }[]>();
  for (const p of purchases) {
    const l = by.get(p.supplierId) ?? [];
    l.push({ amountCents: p.balanceCents, days: Math.max(diffInDays(today, p.invoiceDate), 0) });
    by.set(p.supplierId, l);
  }
  const suppliers = by.size ? await db.supplier.findMany({ where: { clinicId, id: { in: [...by.keys()] } }, select: { id: true, name: true, phone: true } }) : [];
  const rows: SupplierDebtRow[] = suppliers
    .map((s) => {
      const d = by.get(s.id)!;
      return { supplierId: s.id, name: s.name, phone: s.phone, balanceCents: d.reduce((n, x) => n + x.amountCents, 0), purchasesCount: d.length, oldestDays: Math.max(...d.map((x) => x.days)), aging: ageDebts(d) };
    })
    .sort((a, b) => b.balanceCents - a.balanceCents);
  const aging = ageDebts([...by.values()].flat());
  return { rows, totalCents: rows.reduce((n, r) => n + r.balanceCents, 0), aging };
}

export interface SupplierPaymentResult {
  paidCents: number;
  remainingCents: number;
  allocations: { purchaseId: string; number: number; amountCents: number; settled: boolean }[];
}

/**
 * Pago a un proveedor: reparte entre sus compras con deuda de la más vieja a la más nueva (FIFO) y deja un egreso
 * (concepto proveedores, con proveedor y compra) por cada reparto. Con `purchaseId` paga solo esa compra.
 */
export async function paySupplierAccount(
  db: PrismaClient,
  input: { clinicId: string; supplierId: string; payments: MethodLine[]; purchaseId?: string | null; note?: string | null; createdById?: string | null; at?: Date },
): Promise<SupplierPaymentResult> {
  return db.$transaction(async (tx) => {
    const supplier = await tx.supplier.findFirst({ where: { id: input.supplierId, clinicId: input.clinicId }, select: { id: true } });
    if (!supplier) throw new DomainError("El proveedor no existe.");
    const purchases = await tx.purchase.findMany({
      where: { clinicId: input.clinicId, supplierId: input.supplierId, balanceCents: { gt: 0 }, ...(input.purchaseId ? { id: input.purchaseId } : {}) },
      orderBy: [{ invoiceDate: "asc" }, { number: "asc" }],
    });
    const debt = purchases.reduce((n, p) => n + p.balanceCents, 0);
    if (debt <= 0) throw new DomainError(input.purchaseId ? "Esta compra no tiene deuda." : "No le debés nada a este proveedor.");
    const { lines, total } = checkLines(input.payments, debt, input.purchaseId ? "lo que falta pagar de la compra" : "la deuda con el proveedor");
    const { allocations } = allocateFifo(purchases.map((p) => p.balanceCents), total);
    const split = splitLinesByAllocation(lines, allocations);
    const at = input.at ?? new Date();
    const note = input.note?.trim().slice(0, 200) || null;
    const result: SupplierPaymentResult["allocations"] = [];
    for (let i = 0; i < purchases.length; i++) {
      if (allocations[i] <= 0) continue;
      const p = purchases[i];
      for (const l of split[i]) {
        await tx.expense.create({
          data: {
            clinicId: input.clinicId,
            amountCents: l.amountCents,
            category: "SUPPLIER",
            method: l.method,
            description: `Pago · ${purchaseExpenseDescription(p.number, p.invoiceNumber)}${note ? ` · ${note}` : ""}`,
            paidAt: at,
            supplierId: input.supplierId,
            purchaseId: p.id,
            createdById: input.createdById ?? null,
          },
        });
      }
      await tx.purchase.update({ where: { id: p.id }, data: { paidCents: { increment: allocations[i] }, balanceCents: { decrement: allocations[i] } } });
      result.push({ purchaseId: p.id, number: p.number, amountCents: allocations[i], settled: p.balanceCents === allocations[i] });
    }
    return { paidCents: total, remainingCents: debt - total, allocations: result };
  });
}

/** Alta de las filas de egreso que faltan para compras ya pagadas (idempotente). Lo usa el demo y sirve de reparación. */
export async function backfillPurchaseExpenses(db: PrismaClient, clinicId: string): Promise<number> {
  const purchases = await db.purchase.findMany({
    where: { clinicId, paidCents: { gt: 0 } },
    select: { id: true, number: true, invoiceNumber: true, supplierId: true, paidCents: true, paymentMethod: true, createdAt: true, createdById: true, expenses: { select: { amountCents: true } } },
  });
  let created = 0;
  for (const p of purchases) {
    const covered = p.expenses.reduce((n, e) => n + e.amountCents, 0);
    const missing = p.paidCents - covered;
    if (missing <= 0) continue;
    await db.expense.create({
      data: { clinicId, amountCents: missing, category: "SUPPLIER", method: p.paymentMethod ?? "CASH", description: purchaseExpenseDescription(p.number, p.invoiceNumber), paidAt: p.createdAt, supplierId: p.supplierId, purchaseId: p.id, createdById: p.createdById },
    });
    created++;
  }
  return created;
}

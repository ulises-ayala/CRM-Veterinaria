import type { PrismaClient } from "@prisma/client";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABEL,
  PAYMENT_CATEGORIES,
  PAYMENT_CATEGORY_LABEL,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  type ExpenseCategory,
  type PaymentCategory,
  type PaymentMethod,
} from "@/lib/constants";
import { addDays, dayRange, toDateInput, toLocalDateInput } from "@/lib/dates";
import { economicPosition } from "@/lib/account-math";
import { enumerateBuckets, rangeDays, type DateRange, type Granularity } from "@/lib/periods";
import { debtors, supplierDebts } from "./accounts";
import { stockOverview } from "./stock";

export interface FlowRow<K extends string = string> {
  key: K;
  label: string;
  amountCents: number;
  count: number;
  /** 0..1 sobre el total del lado (ingresos o egresos). */
  share: number;
}

export interface FlowPoint {
  key: string;
  start: Date;
  end: Date;
  incomeCents: number;
  expenseCents: number;
}

function rows<K extends string>(data: { key: string; amountCents: number }[], keys: readonly K[], labels: Record<K, string>, total: number): FlowRow<K>[] {
  const acc = new Map<string, { amountCents: number; count: number }>();
  for (const r of data) {
    const c = acc.get(r.key) ?? { amountCents: 0, count: 0 };
    c.amountCents += r.amountCents;
    c.count += 1;
    acc.set(r.key, c);
  }
  return keys
    .filter((k) => acc.has(k))
    .map((k) => ({ key: k, label: labels[k], ...acc.get(k)!, share: total > 0 ? acc.get(k)!.amountCents / total : 0 }))
    .sort((a, b) => b.amountCents - a.amountCents);
}

/** Diario hasta ~2 meses; mensual más allá (la comparación ingresos vs egresos se lee mejor por mes). */
export function flowGranularity(range: DateRange): Granularity {
  return rangeDays(range) <= 62 ? "day" : "month";
}

/** Ingresos (cobros) contra egresos en un período: por concepto, por medio, serie temporal y resultado. */
export async function cashFlow(db: PrismaClient, clinicId: string, opts: { range: DateRange; timeZone: string }) {
  const { range, timeZone } = opts;
  const where = { clinicId, paidAt: { gte: dayRange(range.from, timeZone).start, lt: dayRange(range.to, timeZone).end } };
  const [payments, expenses] = await Promise.all([
    db.payment.findMany({ where, select: { amountCents: true, paidAt: true, method: true, category: true } }),
    db.expense.findMany({ where, select: { amountCents: true, paidAt: true, method: true, category: true } }),
  ]);
  const incomeCents = payments.reduce((n, p) => n + p.amountCents, 0);
  const expenseCents = expenses.reduce((n, p) => n + p.amountCents, 0);

  const granularity = flowGranularity(range);
  const buckets = enumerateBuckets(range, granularity);
  const series: FlowPoint[] = buckets.map((b) => ({ key: b.key, start: b.start, end: b.end, incomeCents: 0, expenseCents: 0 }));
  const idx = new Map<string, number>();
  buckets.forEach((b, i) => {
    for (let d = b.start; d <= b.end; d = addDays(d, 1)) idx.set(toDateInput(d), i);
  });
  for (const p of payments) {
    const i = idx.get(toLocalDateInput(p.paidAt, timeZone));
    if (i !== undefined) series[i].incomeCents += p.amountCents;
  }
  for (const e of expenses) {
    const i = idx.get(toLocalDateInput(e.paidAt, timeZone));
    if (i !== undefined) series[i].expenseCents += e.amountCents;
  }

  return {
    range,
    incomeCents,
    expenseCents,
    netCents: incomeCents - expenseCents,
    incomeCount: payments.length,
    expenseCount: expenses.length,
    incomeByCategory: rows<PaymentCategory>(payments.map((p) => ({ key: p.category, amountCents: p.amountCents })), PAYMENT_CATEGORIES, PAYMENT_CATEGORY_LABEL, incomeCents),
    incomeByMethod: rows<PaymentMethod>(payments.map((p) => ({ key: p.method, amountCents: p.amountCents })), PAYMENT_METHODS, PAYMENT_METHOD_LABEL, incomeCents),
    expenseByCategory: rows<ExpenseCategory>(expenses.map((p) => ({ key: p.category, amountCents: p.amountCents })), EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL, expenseCents),
    expenseByMethod: rows<PaymentMethod>(expenses.map((p) => ({ key: p.method, amountCents: p.amountCents })), PAYMENT_METHODS, PAYMENT_METHOD_LABEL, expenseCents),
    granularity,
    series,
  };
}

/**
 * Posición económica del negocio: resultado de caja del período + lo que te deben los clientes - lo que le debés a los
 * proveedores. Aparte, el stock a costo (plata puesta en mercadería), que no es líquida.
 */
export async function economicSnapshot(db: PrismaClient, clinicId: string, opts: { range: DateRange; timeZone: string; now?: Date }) {
  const [flow, deb, sup, stock] = await Promise.all([
    cashFlow(db, clinicId, opts),
    debtors(db, clinicId, opts.timeZone, opts.now),
    supplierDebts(db, clinicId, opts.timeZone, opts.now),
    stockOverview(db, clinicId),
  ]);
  const stockCents = stock.summary.valueAtCostCents;
  const position = economicPosition({ resultCents: flow.netCents, receivableCents: deb.totalCents, payableCents: sup.totalCents, stockCents });
  return {
    flow,
    receivableCents: deb.totalCents,
    receivableAging: deb.aging,
    debtorsCount: deb.rows.length,
    payableCents: sup.totalCents,
    payableAging: sup.aging,
    suppliersWithDebt: sup.rows.length,
    stockCents,
    stockProducts: stock.summary.trackedCount,
    ...position,
  };
}

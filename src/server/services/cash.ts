import type { PrismaClient } from "@prisma/client";
import { DEFAULT_TIMEZONE, PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { dayRange, toDateOnly } from "@/lib/dates";
import { expectedCash } from "@/lib/account-math";
import { DomainError } from "./events";

export type ByMethod = Record<PaymentMethod, number>;
const zero = (): ByMethod => Object.fromEntries(PAYMENT_METHODS.map((m) => [m, 0])) as ByMethod;

/** Cobros y egresos entre dos instantes (`from` exclusivo, `to` inclusivo), por medio de pago. */
export async function movementsByMethod(db: PrismaClient, clinicId: string, from: Date | null, to: Date) {
  const paidAt = { ...(from ? { gt: from } : {}), lte: to };
  const [inc, exp] = await Promise.all([
    db.payment.groupBy({ by: ["method"], where: { clinicId, paidAt }, _sum: { amountCents: true }, _count: true }),
    db.expense.groupBy({ by: ["method"], where: { clinicId, paidAt }, _sum: { amountCents: true }, _count: true }),
  ]);
  const income = zero();
  const expense = zero();
  let incomeCount = 0;
  let expenseCount = 0;
  for (const r of inc) {
    income[r.method as PaymentMethod] = (income[r.method as PaymentMethod] ?? 0) + (r._sum.amountCents ?? 0);
    incomeCount += r._count;
  }
  for (const r of exp) {
    expense[r.method as PaymentMethod] = (expense[r.method as PaymentMethod] ?? 0) + (r._sum.amountCents ?? 0);
    expenseCount += r._count;
  }
  const sum = (b: ByMethod) => Object.values(b).reduce((n, v) => n + v, 0);
  return { income, expense, incomeCents: sum(income), expenseCents: sum(expense), incomeCount, expenseCount };
}

export async function lastClosure(db: PrismaClient, clinicId: string) {
  return db.cashClosure.findFirst({ where: { clinicId }, orderBy: { closedAt: "desc" }, include: { closedBy: { select: { name: true } } } });
}

/** Turno abierto: desde el último cierre (o desde hoy a las 0 hs si nunca se cerró) hasta ahora. */
export async function currentShift(db: PrismaClient, clinicId: string, timeZone = DEFAULT_TIMEZONE, now = new Date()) {
  const last = await lastClosure(db, clinicId);
  const since = last?.closedAt ?? dayRange(toDateOnly(now, timeZone), timeZone).start;
  const openingCents = last?.countedCents ?? 0;
  const m = await movementsByMethod(db, clinicId, last ? since : new Date(since.getTime() - 1), now);
  return {
    since,
    sinceIsClosure: !!last,
    lastClosure: last,
    openingCents,
    ...m,
    cashIncomeCents: m.income.CASH,
    cashExpenseCents: m.expense.CASH,
    expectedCents: expectedCash(openingCents, m.income.CASH, m.expense.CASH),
  };
}

export interface CloseCashInput {
  clinicId: string;
  /** Efectivo contado en el cajón. */
  countedCents: number;
  /** Fondo con el que se abrió el turno; si no viene, lo que se contó en el cierre anterior. */
  openingCents?: number | null;
  note?: string | null;
  closedById?: string | null;
  timeZone?: string;
  at?: Date;
}

/** Cierre de caja (arqueo). Con diferencia, la nota es obligatoria. Queda en el historial y abre el turno siguiente. */
export async function closeCash(db: PrismaClient, input: CloseCashInput) {
  const at = input.at ?? new Date();
  const tz = input.timeZone ?? DEFAULT_TIMEZONE;
  if (!Number.isSafeInteger(input.countedCents) || input.countedCents < 0) throw new DomainError("El efectivo contado no es válido.");
  if (input.countedCents > 100_000_000 * 100) throw new DomainError("El monto es demasiado grande. Revisá los ceros.");
  const note = input.note?.trim() || null;
  if (note && note.length > 300) throw new DomainError("La nota es muy larga (máximo 300 caracteres).");
  return db.$transaction(async (tx) => {
    const last = await tx.cashClosure.findFirst({ where: { clinicId: input.clinicId }, orderBy: { closedAt: "desc" } });
    if (last && last.closedAt.getTime() >= at.getTime()) throw new DomainError("Ya hay un cierre más reciente.");
    const since = last?.closedAt ?? dayRange(toDateOnly(at, tz), tz).start;
    const opening = input.openingCents ?? last?.countedCents ?? 0;
    if (!Number.isSafeInteger(opening) || opening < 0) throw new DomainError("El fondo inicial no es válido.");
    const paidAt = { gt: last ? since : new Date(since.getTime() - 1), lte: at };
    const [inc, exp, incAll, expAll] = await Promise.all([
      tx.payment.aggregate({ where: { clinicId: input.clinicId, method: "CASH", paidAt }, _sum: { amountCents: true } }),
      tx.expense.aggregate({ where: { clinicId: input.clinicId, method: "CASH", paidAt }, _sum: { amountCents: true } }),
      tx.payment.groupBy({ by: ["method"], where: { clinicId: input.clinicId, paidAt }, _sum: { amountCents: true } }),
      tx.expense.groupBy({ by: ["method"], where: { clinicId: input.clinicId, paidAt }, _sum: { amountCents: true } }),
    ]);
    const cashIn = inc._sum.amountCents ?? 0;
    const cashOut = exp._sum.amountCents ?? 0;
    const expected = expectedCash(opening, cashIn, cashOut);
    const difference = input.countedCents - expected;
    if (difference !== 0 && (!note || note.length < 3)) throw new DomainError("Hay diferencia: contanos en la nota qué pasó.");
    const summary = JSON.stringify({
      income: Object.fromEntries(incAll.map((r) => [r.method, r._sum.amountCents ?? 0])),
      expense: Object.fromEntries(expAll.map((r) => [r.method, r._sum.amountCents ?? 0])),
    });
    return tx.cashClosure.create({
      data: {
        clinicId: input.clinicId,
        closedAt: at,
        periodStart: since,
        openingCents: opening,
        cashIncomeCents: cashIn,
        cashExpenseCents: cashOut,
        expectedCents: expected,
        countedCents: input.countedCents,
        differenceCents: difference,
        summary,
        note,
        closedById: input.closedById ?? null,
      },
    });
  });
}

export async function listClosures(db: PrismaClient, clinicId: string, limit = 30) {
  return db.cashClosure.findMany({ where: { clinicId }, orderBy: { closedAt: "desc" }, take: Math.min(Math.max(limit, 1), 200), include: { closedBy: { select: { name: true } } } });
}

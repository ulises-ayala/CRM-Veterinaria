/** Matemática pura de cuentas corrientes y caja (sin base de datos). Todo en centavos enteros. */

/**
 * Reparte `amount` entre deudas en orden FIFO (la primera es la más vieja). Nunca asigna más que la deuda de cada una.
 * `remaining` es lo que sobra si el pago supera la deuda total.
 */
export function allocateFifo(balances: number[], amount: number): { allocations: number[]; remaining: number } {
  let left = Math.max(amount, 0);
  const allocations = balances.map((b) => {
    const a = Math.min(Math.max(b, 0), left);
    left -= a;
    return a;
  });
  return { allocations, remaining: left };
}

export interface MethodLine {
  method: string;
  amountCents: number;
}

/**
 * Parte los medios de pago (ej: 30.000 efectivo + 20.000 transferencia) entre las asignaciones de cada deuda, en orden.
 * La suma por deuda es exacta y la suma de todo es igual a la de `lines`.
 */
export function splitLinesByAllocation(lines: MethodLine[], allocations: number[]): MethodLine[][] {
  const pool = lines.map((l) => ({ ...l }));
  let i = 0;
  return allocations.map((alloc) => {
    const out: MethodLine[] = [];
    let need = alloc;
    while (need > 0 && i < pool.length) {
      if (pool[i].amountCents <= 0) {
        i++;
        continue;
      }
      const take = Math.min(pool[i].amountCents, need);
      out.push({ method: pool[i].method, amountCents: take });
      pool[i].amountCents -= take;
      need -= take;
    }
    return out;
  });
}

export const AGING_BUCKETS = ["0-30", "31-60", "61-90", "90+"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];
export const AGING_LABEL: Record<AgingBucket, string> = { "0-30": "0 a 30 días", "31-60": "31 a 60 días", "61-90": "61 a 90 días", "90+": "Más de 90 días" };

/** Tramo de antigüedad de una deuda según los días desde que nació. */
export function agingBucket(days: number): AgingBucket {
  if (days <= 30) return "0-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}

export type AgingTotals = Record<AgingBucket, number>;

export function emptyAging(): AgingTotals {
  return { "0-30": 0, "31-60": 0, "61-90": 0, "90+": 0 };
}

/** Suma deudas (monto + antigüedad en días) por tramo. */
export function ageDebts(debts: { amountCents: number; days: number }[]): AgingTotals {
  const t = emptyAging();
  for (const d of debts) if (d.amountCents > 0) t[agingBucket(Math.max(d.days, 0))] += d.amountCents;
  return t;
}

export interface LedgerEntry {
  id: string;
  date: Date;
  /** DEBIT suma a la deuda (venta a cuenta, compra); CREDIT la baja (pago). */
  kind: "DEBIT" | "CREDIT";
  amountCents: number;
}

export type LedgerRow<T extends LedgerEntry = LedgerEntry> = T & { balanceCents: number };

/** Ordena cronológicamente (a igual instante, primero el débito) y calcula el saldo corrido. */
export function buildLedger<T extends LedgerEntry>(entries: T[]): LedgerRow<T>[] {
  const sorted = entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.date.getTime() - b.e.date.getTime() || (a.e.kind === b.e.kind ? 0 : a.e.kind === "DEBIT" ? -1 : 1) || a.i - b.i)
    .map((x) => x.e);
  let balance = 0;
  return sorted.map((e) => {
    balance += e.kind === "DEBIT" ? e.amountCents : -e.amountCents;
    return { ...e, balanceCents: balance };
  });
}

/** Efectivo que debería haber en el cajón: fondo + cobros en efectivo - egresos en efectivo. */
export function expectedCash(openingCents: number, cashIncomeCents: number, cashExpenseCents: number): number {
  return openingCents + cashIncomeCents - cashExpenseCents;
}

/** Posición económica = resultado de caja + a cobrar - a pagar (con o sin el stock a costo). */
export function economicPosition(input: { resultCents: number; receivableCents: number; payableCents: number; stockCents: number }) {
  const base = input.resultCents + input.receivableCents - input.payableCents;
  return { baseCents: base, withStockCents: base + input.stockCents };
}

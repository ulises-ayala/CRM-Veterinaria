/**
 * Matemática pura de ventas y stock. Todo en enteros:
 *  - dinero en centavos
 *  - cantidades en milésimas de unidad (1 kg = 1000): evita errores de punto flotante al descontar stock fraccionado.
 */

/** "1,5" / "0.250" / "2" → milésimas (1500 / 250 / 2000). null si no es una cantidad válida (> 0, hasta 3 decimales). */
export function parseQty(input: string): number | null {
  const s = input.trim().replace(/\s/g, "");
  if (!/^\d+([.,]\d{1,3})?$/.test(s)) return null;
  const [int, dec = ""] = s.replace(",", ".").split(".");
  const milli = Number(int) * 1000 + Number(dec.padEnd(3, "0"));
  return Number.isSafeInteger(milli) && milli > 0 ? milli : null;
}

/** Milésimas → texto editable ("1,5", "2", "0,25"). */
export function qtyToInput(milli: number): string {
  const sign = milli < 0 ? "-" : "";
  const abs = Math.abs(milli);
  const int = Math.floor(abs / 1000);
  const dec = String(abs % 1000).padStart(3, "0").replace(/0+$/, "");
  return `${sign}${int}${dec ? `,${dec}` : ""}`;
}

/** "2 u" no se muestra como "2 u": las unidades enteras van sin etiqueta; lo fraccionable con su unidad ("1,5 kg"). */
export function formatQty(milli: number, unitLabel = "u"): string {
  const text = qtyToInput(milli);
  return unitLabel === "u" ? text : `${text} ${unitLabel}`;
}

/** Importe de un renglón: precio unitario × cantidad, redondeado al centavo (mitad hacia arriba). BigInt: sin desbordes. */
export function lineAmount(unitPriceCents: number, qtyMilli: number): number {
  if (unitPriceCents === 0 || qtyMilli === 0) return 0;
  const neg = unitPriceCents < 0 !== qtyMilli < 0;
  const p = BigInt(Math.abs(unitPriceCents)) * BigInt(Math.abs(qtyMilli));
  const r = Number((p * BigInt(2) + BigInt(1000)) / BigInt(2000));
  return neg ? -r : r;
}

/** Precio con la promoción aplicada, redondeado al centavo. */
export function promoPrice(listCents: number, promoPct: number): number {
  const pct = Math.min(Math.max(Math.round(promoPct), 0), 100);
  return Math.round((listCents * (100 - pct)) / 100);
}

/** Total del renglón con su descuento en %. */
export function lineTotal(unitPriceCents: number, qtyMilli: number, discountPct = 0): number {
  const gross = lineAmount(unitPriceCents, qtyMilli);
  const pct = Math.min(Math.max(Math.round(discountPct), 0), 100);
  return gross - Math.round((gross * pct) / 100);
}

/**
 * Reparte `amount` entre las posiciones según `weights` con el método del mayor resto:
 * la suma da EXACTAMENTE `amount` y ninguna posición con peso 0 recibe nada.
 */
export function allocateByWeights(amount: number, weights: number[]): number[] {
  const total = weights.reduce((n, w) => n + w, 0);
  if (amount === 0 || total <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (amount * w) / total);
  const base = exact.map(Math.floor);
  let rest = amount - base.reduce((n, v) => n + v, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .filter((x) => weights[x.i] > 0)
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; rest > 0 && order.length > 0; k = (k + 1) % order.length, rest--) base[order[k].i] += 1;
  return base;
}

export interface TotalsLine {
  qtyMilli: number;
  unitPriceCents: number;
  discountPct?: number;
  paymentCategory: string;
}

export interface Totals {
  /** Suma de los renglones con su descuento. */
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  /** Total de cada renglón DESPUÉS de repartir el descuento global (suma = totalCents). */
  netLineCents: number[];
  /** Total por categoría de cobro (suma = totalCents). */
  byCategory: Record<string, number>;
  /** Importe base (precio × cantidad, sin descuento manual) para medir el descuento total. */
  baseCents: number;
}

export type GlobalDiscount = { mode: "PCT"; value: number } | { mode: "AMOUNT"; value: number } | null | undefined;

export function computeTotals(lines: TotalsLine[], discount?: GlobalDiscount): Totals {
  const lineTotals = lines.map((l) => lineTotal(l.unitPriceCents, l.qtyMilli, l.discountPct ?? 0));
  const baseCents = lines.reduce((n, l) => n + lineAmount(l.unitPriceCents, l.qtyMilli), 0);
  const subtotalCents = lineTotals.reduce((n, v) => n + v, 0);
  let discountCents = 0;
  if (discount) {
    discountCents = discount.mode === "PCT" ? Math.round((subtotalCents * Math.min(Math.max(discount.value, 0), 100)) / 100) : Math.max(discount.value, 0);
    discountCents = Math.min(discountCents, subtotalCents);
  }
  const shares = allocateByWeights(discountCents, lineTotals);
  const netLineCents = lineTotals.map((v, i) => v - shares[i]);
  const byCategory: Record<string, number> = {};
  lines.forEach((l, i) => {
    byCategory[l.paymentCategory] = (byCategory[l.paymentCategory] ?? 0) + netLineCents[i];
  });
  return { subtotalCents, discountCents, totalCents: subtotalCents - discountCents, netLineCents, byCategory, baseCents };
}

/** Descuento manual total (renglones + global) sobre el importe base, en % con decimales. */
export function manualDiscountPct(baseCents: number, totalCents: number): number {
  if (baseCents <= 0) return 0;
  return Math.max(0, ((baseCents - totalCents) * 100) / baseCents);
}

export interface PaymentRowPlan {
  method: string;
  category: string;
  amountCents: number;
}

/**
 * Reparte cada medio de pago entre las categorías de la venta para que el análisis de Cobros siga siendo verdadero:
 *  1. el total cobrado se reparte entre categorías en proporción a lo que pesa cada una en la venta (mayor resto);
 *  2. cada medio de pago consume esa "capacidad" por categoría, también proporcional (mayor resto).
 * Resultado: la suma por medio y la suma por categoría son EXACTAS, y no queda ningún centavo flotando.
 * `capacityByCategory` es lo que todavía falta cobrar de cada categoría (en una venta nueva, el total por categoría).
 */
export function planPaymentRows(
  paymentLines: { method: string; amountCents: number }[],
  capacityByCategory: Record<string, number>,
): PaymentRowPlan[] {
  const cats = Object.keys(capacityByCategory).filter((c) => capacityByCategory[c] > 0);
  const paid = paymentLines.reduce((n, p) => n + p.amountCents, 0);
  const capTotal = cats.reduce((n, c) => n + capacityByCategory[c], 0);
  if (paid > capTotal) throw new RangeError("El cobro supera lo pendiente.");
  let remaining = allocateByWeights(paid, cats.map((c) => capacityByCategory[c]));
  const rows: PaymentRowPlan[] = [];
  for (const line of paymentLines) {
    if (line.amountCents <= 0) continue;
    const part = allocateByWeights(line.amountCents, remaining);
    part.forEach((amt, i) => {
      if (amt > 0) rows.push({ method: line.method, category: cats[i], amountCents: amt });
    });
    remaining = remaining.map((r, i) => r - part[i]);
  }
  return rows;
}

/** Margen sobre el costo en % (null sin costo). */
export function marginPct(costCents: number, priceCents: number): number | null {
  if (costCents <= 0) return null;
  return Math.round(((priceCents - costCents) / costCents) * 1000) / 10;
}

/** Precio de venta a partir del costo y un margen sobre costo; se redondea a pesos enteros. */
export function priceFromMargin(costCents: number, margin: number): number {
  return Math.round((costCents * (1 + margin / 100)) / 100) * 100;
}

/** Valor del stock: cantidad × valor unitario. */
export function stockValue(stockMilli: number, unitCents: number): number {
  return lineAmount(unitCents, Math.max(stockMilli, 0));
}

export function isLowStock(stockMilli: number, minMilli: number, trackStock = true): boolean {
  return trackStock && minMilli > 0 && stockMilli <= minMilli;
}

/** Número de comprobante: "N° 0012". */
export function formatSaleNumber(n: number): string {
  return `N° ${String(n).padStart(4, "0")}`;
}

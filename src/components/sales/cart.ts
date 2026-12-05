import type { PosProduct } from "@/server/services/catalog";
import { computeTotals, formatQty, lineAmount, lineTotal, parseQty, qtyToInput, type GlobalDiscount } from "@/lib/sales-math";
import { parseAmountToCents } from "@/lib/money";

/** Renglón del carrito. Los campos de texto son lo que escribe la persona (se convierten al calcular). */
export interface CartLine {
  key: string;
  product: PosProduct;
  /** "2", "1,5" */
  qty: string;
  /** Solo precio abierto: "3.500" */
  price: string;
  /** Descuento del renglón en %: "10" */
  discount: string;
  /** Solo descripción abierta */
  description: string;
}

let seq = 0;
export const newKey = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

export function newLine(product: PosProduct, qtyMilli?: number): CartLine {
  return {
    key: newKey(),
    product,
    qty: qtyToInput(qtyMilli ?? 1000),
    price: "",
    discount: "",
    description: "",
  };
}

/** Agrega al carrito: si el ítem ya está (y no es de descripción/precio abierto), suma la cantidad. */
export function addToCart(lines: CartLine[], product: PosProduct, qtyMilli = 1000): { lines: CartLine[]; key: string } {
  const mergeable = product.priceMode !== "OPEN" && product.descriptionMode !== "OPEN";
  const i = mergeable ? lines.findIndex((l) => l.product.id === product.id && !l.discount) : -1;
  if (i >= 0) {
    const cur = parseQty(lines[i].qty) ?? 0;
    const next = [...lines];
    next[i] = { ...next[i], qty: qtyToInput(cur + qtyMilli) };
    return { lines: next, key: next[i].key };
  }
  const line = newLine(product, qtyMilli);
  return { lines: [...lines, line], key: line.key };
}

export interface ResolvedCartLine {
  line: CartLine;
  qtyMilli: number | null;
  unitPriceCents: number | null;
  discountPct: number;
  /** Mensaje de validación del renglón (cantidad inválida, falta precio…). */
  error: string | null;
  totalCents: number;
  baseCents: number;
}

export function resolveLine(l: CartLine): ResolvedCartLine {
  const qtyMilli = parseQty(l.qty);
  const open = l.product.priceMode === "OPEN";
  const typed = open ? parseAmountToCents(l.price) : null;
  const unitPriceCents = open ? (typed && typed > 0 ? typed : null) : l.product.priceCents;
  const dRaw = l.discount.trim();
  const d = dRaw === "" ? 0 : Number(dRaw.replace(",", "."));
  const discountPct = Number.isInteger(d) && d >= 0 && d <= 100 ? d : 0;
  let error: string | null = null;
  if (qtyMilli === null) error = "Cantidad inválida";
  else if (l.product.unitMode === "UNIT" && qtyMilli % 1000 !== 0) error = "Va por unidad entera";
  else if (open && unitPriceCents === null) error = "Ingresá el precio";
  else if (dRaw !== "" && (!Number.isInteger(d) || d < 0 || d > 100)) error = "Descuento de 0 a 100";
  const ok = qtyMilli !== null && unitPriceCents !== null;
  return {
    line: l,
    qtyMilli,
    unitPriceCents,
    discountPct,
    error,
    totalCents: ok ? lineTotal(unitPriceCents, qtyMilli, discountPct) : 0,
    baseCents: ok ? lineAmount(unitPriceCents, qtyMilli) : 0,
  };
}

export function cartTotals(lines: CartLine[], discount: GlobalDiscount) {
  const resolved = lines.map(resolveLine);
  const valid = resolved.filter((r) => r.qtyMilli !== null && r.unitPriceCents !== null);
  const totals = computeTotals(
    valid.map((r) => ({ qtyMilli: r.qtyMilli!, unitPriceCents: r.unitPriceCents!, discountPct: r.discountPct, paymentCategory: r.line.product.paymentCategory })),
    discount,
  );
  return { resolved, totals, hasErrors: resolved.some((r) => r.error) };
}

/** Líneas para enviar al servidor (el precio solo viaja si es abierto: el resto lo pone el catálogo). */
export function toPayloadLines(resolved: ResolvedCartLine[]) {
  return resolved.map((r) => ({
    productId: r.line.product.id,
    qtyMilli: r.qtyMilli!,
    unitPriceCents: r.line.product.priceMode === "OPEN" ? r.unitPriceCents : null,
    discountPct: r.discountPct,
    description: r.line.product.descriptionMode === "OPEN" ? r.line.description.trim() || null : null,
  }));
}

export { formatQty };

import { addDays, diffInDays } from "./dates";
import { percentChange } from "./money";

/** Variación contra el período anterior: porcentaje (null sin base) y dirección. */
export interface Delta {
  pct: number | null;
  direction: "up" | "down" | "flat";
}

export function deltaOf(current: number, previous: number): Delta {
  const pct = percentChange(current, previous);
  if (pct === null) return { pct: null, direction: current > 0 ? "up" : "flat" };
  return { pct, direction: pct > 0 ? "up" : pct < 0 ? "down" : "flat" };
}

export interface RankItem {
  label: string;
  value: number;
}

/**
 * Los `n` primeros por valor (de mayor a menor) y el resto sumado en "Otros".
 * Las etiquetas de `tail` (ej. "Sin dato") nunca compiten por el top: van al final, después de "Otros".
 */
export function topWithOthers(items: RankItem[], n: number, opts: { othersLabel?: string; tail?: string[] } = {}): RankItem[] {
  const othersLabel = opts.othersLabel ?? "Otros";
  const tail = new Set(opts.tail ?? []);
  const ranked = items.filter((i) => i.value > 0 && !tail.has(i.label)).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, "es"));
  const head = ranked.slice(0, n);
  const rest = ranked.slice(n).reduce((s, i) => s + i.value, 0);
  const out = [...head];
  if (rest > 0) out.push({ label: othersLabel, value: rest });
  for (const i of items) if (tail.has(i.label) && i.value > 0) out.push(i);
  return out;
}

/** "2026-12" de una fecha de calendario (mediodía UTC). */
export function monthKey(d: Date): string {
  return d.toISOString().slice(0, 7);
}

/** Los últimos `n` meses calendario terminando en el de `today`, del más viejo al más nuevo. */
export function lastMonthKeys(today: Date, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1, 12));
    out.push(monthKey(d));
  }
  return out;
}

/** Primer día (mediodía UTC) del mes más viejo de `lastMonthKeys(today, n)`. */
export function monthsAgoStart(today: Date, n: number): Date {
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (n - 1), 1, 12));
}

const MONTHS_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTHS_FULL = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-03" → "mar 26" (eje) / "marzo de 2026" (completa). */
export function monthLabel(key: string, full = false): string {
  const [y, m] = key.split("-").map(Number);
  if (!y || !m) return key;
  return full ? `${MONTHS_FULL[m - 1]} de ${y}` : `${MONTHS_ES[m - 1]} ${String(y).slice(2)}`;
}

/** Fecha desde la cual un cliente cuenta como "sin actividad": hoy menos `months` meses calendario. */
export function inactivityCutoff(today: Date, months: number): Date {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() - months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0, 12)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(today.getUTCDate(), lastDay), 12));
}

/** Un cliente está inactivo si su última actividad (o, si nunca tuvo, su alta) es anterior al corte. */
export function isInactive(lastActivity: Date | null, createdDay: Date, cutoff: Date): boolean {
  return (lastActivity ?? createdDay).getTime() < cutoff.getTime();
}

/** Días de atraso de un vencimiento (0 si no venció). */
export function daysOverdue(due: Date, today: Date): number {
  return Math.max(diffInDays(today, due), 0);
}

/** Fecha de la deuda más vieja dado cuántos días tiene. */
export function dateFromAge(today: Date, days: number): Date {
  return addDays(today, -days);
}

/**
 * Importe neto de un renglón de venta: prorratea el descuento global de la venta entre sus renglones
 * (los renglones suman `subtotal`; el total ya trae el descuento), así los rubros suman lo mismo que las ventas.
 */
export function netLineCents(lineTotalCents: number, saleSubtotalCents: number, saleTotalCents: number): number {
  if (saleSubtotalCents <= 0 || saleSubtotalCents === saleTotalCents) return lineTotalCents;
  return Math.round((lineTotalCents * saleTotalCents) / saleSubtotalCents);
}

/** Porcentaje 0..1 seguro (0 si no hay base). */
export function ratio(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

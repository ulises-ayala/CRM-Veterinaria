import { addDays, diffInDays, parseDateInput, startOfWeek, toDateInput } from "./dates";

/**
 * Períodos de análisis. Todo trabaja con FECHAS DE CALENDARIO (mediodía UTC, ver dates.ts),
 * con extremos inclusivos. La conversión a instantes la hace el servicio con `dayRange`.
 */
export const PERIOD_PRESETS = ["today", "week", "month", "lastMonth", "6months", "custom"] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];
export const PERIOD_LABEL: Record<PeriodPreset, string> = {
  today: "Hoy",
  week: "Esta semana",
  month: "Este mes",
  lastMonth: "Mes pasado",
  "6months": "Últimos 6 meses",
  custom: "Personalizado",
};

export interface DateRange {
  from: Date;
  to: Date;
}

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12));
const firstOfMonth = (d: Date, monthOffset = 0) => utc(d.getUTCFullYear(), d.getUTCMonth() + monthOffset, 1);
const lastOfMonth = (d: Date, monthOffset = 0) => utc(d.getUTCFullYear(), d.getUTCMonth() + monthOffset + 1, 0);

export function isPeriodPreset(v: string | undefined): v is PeriodPreset {
  return !!v && (PERIOD_PRESETS as readonly string[]).includes(v);
}

/** Resuelve un preset (o un rango personalizado "yyyy-MM-dd") a fechas de calendario. */
export function resolvePeriod(
  preset: PeriodPreset,
  today: Date,
  custom?: { from?: string; to?: string },
): DateRange & { preset: PeriodPreset } {
  switch (preset) {
    case "today":
      return { preset, from: today, to: today };
    case "week":
      return { preset, from: startOfWeek(today), to: today };
    case "month":
      return { preset, from: firstOfMonth(today), to: today };
    case "lastMonth":
      return { preset, from: firstOfMonth(today, -1), to: lastOfMonth(today, -1) };
    case "6months":
      return { preset, from: firstOfMonth(today, -5), to: today };
    case "custom": {
      let from = (custom?.from && parseDateInput(custom.from)) || firstOfMonth(today);
      let to = (custom?.to && parseDateInput(custom.to)) || today;
      if (from > to) [from, to] = [to, from];
      return { preset, from, to };
    }
  }
}

/** Cantidad de días del rango (inclusivo). */
export function rangeDays({ from, to }: DateRange): number {
  return diffInDays(to, from) + 1;
}

/**
 * Período anterior equivalente. Un mes en curso se compara con el mismo tramo del mes anterior
 * ("1–4 dic" vs "1–4 nov"); el resto, con el tramo inmediatamente anterior de igual largo.
 */
export function previousPeriod(range: DateRange): DateRange {
  const { from, to } = range;
  const sameMonth = from.getUTCFullYear() === to.getUTCFullYear() && from.getUTCMonth() === to.getUTCMonth();
  if (from.getUTCDate() === 1 && sameMonth) {
    const pFrom = firstOfMonth(from, -1);
    const pLast = lastOfMonth(from, -1);
    const pTo = utc(pFrom.getUTCFullYear(), pFrom.getUTCMonth(), Math.min(to.getUTCDate(), pLast.getUTCDate()));
    return { from: pFrom, to: pTo };
  }
  const n = rangeDays(range);
  return { from: addDays(from, -n), to: addDays(from, -1) };
}

export type Granularity = "day" | "week" | "month";

/** Diario hasta ~2 meses, semanal hasta ~1 año, mensual más allá. */
export function granularityFor(range: DateRange): Granularity {
  const n = rangeDays(range);
  if (n <= 62) return "day";
  if (n <= 370) return "week";
  return "month";
}

export interface Bucket {
  /** Clave estable "yyyy-MM-dd" (primer día del bucket). */
  key: string;
  start: Date;
  end: Date;
}

/** Buckets contiguos que cubren el rango; el primero/último se recortan al rango. */
export function enumerateBuckets(range: DateRange, g: Granularity): Bucket[] {
  const out: Bucket[] = [];
  let cursor = range.from;
  while (cursor <= range.to) {
    let end: Date;
    if (g === "day") end = cursor;
    else if (g === "week") end = addDays(startOfWeek(cursor), 6);
    else end = lastOfMonth(cursor);
    if (end > range.to) end = range.to;
    out.push({ key: toDateInput(cursor), start: cursor, end });
    cursor = addDays(end, 1);
  }
  return out;
}

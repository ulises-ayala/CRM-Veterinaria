import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { Granularity } from "./periods";

/**
 * Eje Y "lindo": devuelve ticks parejos (0, step, 2·step…) con un máximo que cubre `max`.
 * Trabaja con cualquier unidad (acá, centavos).
 */
export function niceTicks(max: number, intervals = 3): { ticks: number[]; max: number } {
  if (!(max > 0)) return { ticks: [0, 1], max: 1 };
  const rough = max / intervals;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = ([1, 2, 2.5, 3, 4, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow);
  const top = step * Math.ceil(max / step);
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return { ticks, max: top };
}

const short = (d: Date, pattern: string) => format(d, pattern, { locale: es }).replace(/\./g, "");

/** Etiquetas de un bucket de la serie. `axis` = corta para el eje X; `full` = para tooltip y tabla. */
export function bucketLabels(start: Date, end: Date, g: Granularity): { axis: string; full: string } {
  if (g === "day") return { axis: short(start, "d MMM"), full: short(start, "EEEE d 'de' MMMM") };
  if (g === "week") {
    const same = start.getTime() === end.getTime();
    return {
      axis: short(start, "d MMM"),
      full: same ? short(start, "d MMM") : `${short(start, "d MMM")} – ${short(end, "d MMM")}`,
    };
  }
  return { axis: short(start, "MMM yy"), full: short(start, "MMMM 'de' yyyy") };
}

export interface XY {
  x: number;
  y: number;
}

/**
 * Curva monótona (Fritsch–Carlson) como path SVG: suave pero sin "rebotes" por encima o por debajo
 * de los datos (un peso nunca parece haber bajado más de lo real).
 */
export function monotonePath(pts: XY[]): string {
  const n = pts.length;
  if (n === 0) return "";
  const f = (v: number) => Math.round(v * 100) / 100;
  if (n === 1) return `M${f(pts[0].x)} ${f(pts[0].y)}`;
  if (n === 2) return `M${f(pts[0].x)} ${f(pts[0].y)}L${f(pts[1].x)} ${f(pts[1].y)}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    slope[i] = dx[i] === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx[i];
  }
  const m: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) m[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  m[n - 1] = slope[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * slope[i];
      m[i + 1] = t * b * slope[i];
    }
  }
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${f(pts[i].x + h)} ${f(pts[i].y + m[i] * h)} ${f(pts[i + 1].x - h)} ${f(pts[i + 1].y - m[i + 1] * h)} ${f(pts[i + 1].x)} ${f(pts[i + 1].y)}`;
  }
  return d;
}

/**
 * Eje Y que NO arranca en cero (para pesos): relleno proporcional al rango y ticks "lindos".
 * Un gato de 4 kg y un perro de 35 kg usan toda la altura del gráfico.
 */
export function niceRange(min: number, max: number, intervals = 3): { min: number; max: number; ticks: number[] } {
  const span = Math.max(max - min, Math.abs(max) * 0.06, 0.001);
  const lo = min - span * 0.3;
  const hi = max + span * 0.3;
  const rough = (hi - lo) / intervals;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow;
  const start = Math.max(0, Math.floor(lo / step) * step);
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return { min: start, max: end, ticks };
}

/** Deja solo las etiquetas que entran sin pisarse (por pixeles). Prioriza la primera y la última. */
export function thinLabels<T extends { x: number }>(items: T[], minGap: number): T[] {
  const kept: T[] = [];
  for (const it of items) {
    if (kept.length === 0 || it.x - kept[kept.length - 1].x >= minGap) kept.push(it);
  }
  const last = items[items.length - 1];
  if (last && kept[kept.length - 1] !== last) {
    while (kept.length > 1 && last.x - kept[kept.length - 1].x < minGap) kept.pop();
    kept.push(last);
  }
  return kept;
}

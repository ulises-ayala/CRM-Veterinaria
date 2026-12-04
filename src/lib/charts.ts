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

import { z } from "zod";

/**
 * Horario de atención por día de la semana. El índice es el del calendario de JS (0 = domingo … 6 = sábado).
 * `null` = cerrado ese día. Se guarda como JSON en `Clinic.businessHours`.
 */
export interface DayHours {
  open: string; // "HH:mm"
  close: string; // "HH:mm"
}
export type BusinessHours = (DayHours | null)[];

export const WEEKDAY_LABEL = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
/** Orden de presentación: lunes a domingo. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const DEFAULT_BUSINESS_HOURS: BusinessHours = [
  null,
  { open: "09:00", close: "20:00" },
  { open: "09:00", close: "20:00" },
  { open: "09:00", close: "20:00" },
  { open: "09:00", close: "20:00" },
  { open: "09:00", close: "20:00" },
  { open: "09:00", close: "13:00" },
];

const hhmm = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function toMinutes(t: string): number {
  const m = hhmm.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

export function fromMinutes(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

export const dayHoursSchema = z
  .object({ open: z.string().regex(hhmm, "Hora inválida"), close: z.string().regex(hhmm, "Hora inválida") })
  .refine((d) => toMinutes(d.close) > toMinutes(d.open), "El cierre tiene que ser después de la apertura")
  .nullable();

export const businessHoursSchema = z.array(dayHoursSchema).length(7);

/** Lee el JSON guardado; ante cualquier problema vuelve al horario por defecto (nunca rompe la agenda). */
export function parseBusinessHours(raw: string | null | undefined): BusinessHours {
  if (!raw) return DEFAULT_BUSINESS_HOURS;
  try {
    const parsed = businessHoursSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return DEFAULT_BUSINESS_HOURS;
    return parsed.data.map((d) => (d ? { open: fromMinutes(toMinutes(d.open)), close: fromMinutes(toMinutes(d.close)) } : null));
  } catch {
    return DEFAULT_BUSINESS_HOURS;
  }
}

export function serializeBusinessHours(h: BusinessHours): string {
  return JSON.stringify(businessHoursSchema.parse(h));
}

/** Horario de una fecha "yyyy-MM-dd" (null = cerrado). */
export function hoursForDate(hours: BusinessHours, dateKey: string): DayHours | null {
  const d = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return hours[d.getUTCDay()] ?? null;
}

export interface Busy {
  start: number;
  end: number;
}

/**
 * Horarios de inicio sugeridos para un turno: cada `step` minutos dentro del horario de atención,
 * que no se pisen con `busy` ni terminen después del cierre. Con `nowMin` se descartan los pasados.
 * Día cerrado → sin sugerencias (se puede agendar igual como sobreturno).
 */
export function suggestSlots(
  day: DayHours | null,
  p: { durationMin: number; busy: Busy[]; nowMin?: number | null; step?: number },
): number[] {
  if (!day) return [];
  const step = p.step ?? 30;
  const open = toMinutes(day.open);
  const close = toMinutes(day.close);
  const out: number[] = [];
  for (let t = open; t + p.durationMin <= close; t += step) {
    if (p.nowMin != null && t < p.nowMin) continue;
    if (p.busy.some((b) => t < b.end && b.start < t + p.durationMin)) continue;
    out.push(t);
  }
  return out;
}

/**
 * Horas de inicio y fin (enteras) de la grilla: cubre el horario de atención de los días mostrados
 * y se amplía para que ningún turno quede afuera. Sin horario ni turnos usa 9–20.
 */
export function gridBounds(
  hours: BusinessHours,
  dateKeys: string[],
  appts: { startMin: number; durationMin: number }[],
): { startHour: number; endHour: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const k of dateKeys) {
    const h = hoursForDate(hours, k);
    if (!h) continue;
    min = Math.min(min, toMinutes(h.open));
    max = Math.max(max, toMinutes(h.close));
  }
  for (const a of appts) {
    min = Math.min(min, a.startMin);
    max = Math.max(max, a.startMin + a.durationMin);
  }
  if (!Number.isFinite(min)) {
    min = 9 * 60;
    max = 20 * 60;
  }
  const startHour = Math.max(0, Math.floor(min / 60));
  const endHour = Math.min(24, Math.max(startHour + 4, Math.ceil(max / 60)));
  return { startHour, endHour };
}

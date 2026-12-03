import { format } from "date-fns";
import { es } from "date-fns/locale";
import { DEFAULT_TIMEZONE } from "./constants";

/**
 * Convención de fechas:
 * - "Fecha de calendario" (evento, vencimiento, nacimiento, peso): se guarda al MEDIODÍA UTC
 *   del día elegido. Así se ve el mismo día en cualquier zona horaria razonable.
 * - Instantes reales (turnos, avisos): UTC puro; se muestran en la zona de la clínica.
 */
const DAY_MS = 86_400_000;

function partsInZone(date: Date, timeZone: string) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
  };
}

/** Hoy como fecha de calendario (mediodía UTC) en la zona de la clínica. */
export function todayDate(timeZone = DEFAULT_TIMEZONE, now = new Date()): Date {
  const { year, month, day } = partsInZone(now, timeZone);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** Normaliza cualquier instante a fecha de calendario (mediodía UTC) según la zona. */
export function toDateOnly(date: Date, timeZone = DEFAULT_TIMEZONE): Date {
  const { year, month, day } = partsInZone(date, timeZone);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** Parsea "yyyy-MM-dd" (input type=date) a fecha de calendario. */
export function parseDateInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

export function diffInDays(a: Date, b: Date): number {
  return Math.round((toUtcDay(a) - toUtcDay(b)) / DAY_MS);
}

function toUtcDay(d: Date) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** dd/MM/yyyy para fechas de calendario. */
export function formatDate(date: Date): string {
  return format(new Date(date.getTime()), "dd/MM/yyyy", { locale: es });
}

/** "12 de marzo de 2027" */
export function formatDateLong(date: Date): string {
  return format(date, "d 'de' MMMM 'de' yyyy", { locale: es });
}

/** "12 mar 2027" */
export function formatDateShort(date: Date): string {
  return format(date, "d MMM yyyy", { locale: es }).replace(".", "");
}

/** "jueves 3 de diciembre" */
export function formatDayName(date: Date): string {
  return format(date, "EEEE d 'de' MMMM", { locale: es });
}

/** Instante → hora "15:30" en la zona de la clínica. */
export function formatTime(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("es-AR", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

/** Instante → "dd/MM/yyyy HH:mm" en la zona de la clínica. */
export function formatDateTime(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  const d = toDateOnly(date, timeZone);
  return `${formatDate(d)} ${formatTime(date, timeZone)}`;
}

/** "hace 3 días" / "en 5 días" / "hoy" / "mañana" */
export function relativeDays(date: Date, today: Date): string {
  const n = diffInDays(date, today);
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  if (n > 0) return `en ${n} días`;
  return `hace ${-n} días`;
}

/** Instante UTC para (hoy + dayOffset) a la hora local indicada, en zona de la clínica (offset fijo -3 para AR). */
export function zonedInstant(dayOffset: number, hour: number, minute = 0, timeZone = DEFAULT_TIMEZONE): Date {
  const base = todayDate(timeZone);
  const probe = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + dayOffset, hour, minute));
  // corrige por el offset real de la zona en ese día
  const p = partsInZone(probe, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const offset = asUtc - probe.getTime();
  return new Date(probe.getTime() - offset);
}

/** "yyyy-MM-dd" + "HH:mm" en la zona de la clínica → instante UTC. Devuelve null si algo es inválido. */
export function localToInstant(dateInput: string, time: string, timeZone = DEFAULT_TIMEZONE): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput);
  const t = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, mo, da, h, mi] = [Number(d[1]), Number(d[2]), Number(d[3]), Number(t[1]), Number(t[2])];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return null;
  const probe = new Date(Date.UTC(y, mo - 1, da, h, mi));
  if (Number.isNaN(probe.getTime())) return null;
  const p = partsInZone(probe, timeZone);
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - probe.getTime();
  return new Date(probe.getTime() - offset);
}

/** Rango [inicio, fin) de un día de calendario en la zona de la clínica. */
export function dayRange(day: Date, timeZone = DEFAULT_TIMEZONE): { start: Date; end: Date } {
  const key = toDateInput(day);
  const next = toDateInput(addDays(day, 1));
  return { start: localToInstant(key, "00:00", timeZone)!, end: localToInstant(next, "00:00", timeZone)! };
}

/** Minutos desde medianoche local de un instante. */
export function minutesOfDay(date: Date, timeZone = DEFAULT_TIMEZONE): number {
  const p = partsInZone(date, timeZone);
  return p.hour * 60 + p.minute;
}

/** Instante → "yyyy-MM-dd" local. */
export function toLocalDateInput(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  return toDateInput(toDateOnly(date, timeZone));
}

/** Instante → "HH:mm" local. */
export function toLocalTimeInput(date: Date, timeZone = DEFAULT_TIMEZONE): string {
  return formatTime(date, timeZone);
}

/** Lunes de la semana de una fecha de calendario. */
export function startOfWeek(day: Date): Date {
  const dow = (day.getUTCDay() + 6) % 7; // lunes = 0
  return addDays(day, -dow);
}

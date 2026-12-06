import { diffInDays, toDateOnly } from "./dates";
import { FEVER_C, HYPOTHERMIA_C, type StayEntryKind, type StayKind } from "./constants";

/**
 * Reglas puras de internación y guardería (sin base de datos): noches cobrables, cronograma de dosis,
 * alertas de signos vitales, solapamiento de jaulas y permisos por rol.
 */

const HOUR = 3_600_000;

/**
 * Noches a cobrar con la tarifa diaria: **noches calendario** entre el día de ingreso y el día del alta
 * (en la zona de la clínica), con **mínimo 1** (una estadía de pocas horas el mismo día cuenta como una).
 * Ej.: ingresa lunes 18 h, sale miércoles 10 h → 2 noches; ingresa y sale el mismo día → 1.
 */
export function chargeableNights(admittedAt: Date, endAt: Date, timeZone: string): number {
  const n = diffInDays(toDateOnly(endAt, timeZone), toDateOnly(admittedAt, timeZone));
  return Math.max(1, n);
}

/** "Día 3" de una internación: el día de ingreso es el día 1. */
export function stayDayNumber(admittedAt: Date, now: Date, timeZone: string): number {
  return Math.max(1, diffInDays(toDateOnly(now, timeZone), toDateOnly(admittedAt, timeZone)) + 1);
}

/**
 * Horarios de una indicación "cada N horas" que caen en [from, to], contando desde `startsAt` (que es la primera dosis).
 * Si hay `endsAt`, no pasa de ahí. Es aritmética de instantes (sin horario de verano en Argentina).
 */
export function scheduleTimes(p: { startsAt: Date; everyHours: number; from: Date; to: Date; endsAt?: Date | null }): Date[] {
  if (!(p.everyHours > 0)) return [];
  const step = p.everyHours * HOUR;
  const limit = p.endsAt && p.endsAt.getTime() < p.to.getTime() ? p.endsAt.getTime() : p.to.getTime();
  const start = p.startsAt.getTime();
  const first = p.from.getTime() <= start ? 0 : Math.ceil((p.from.getTime() - start) / step);
  const out: Date[] = [];
  for (let k = first; ; k++) {
    const t = start + k * step;
    if (t > limit) break;
    out.push(new Date(t));
    if (out.length > 500) break;
  }
  return out;
}

export type DoseState = "OVERDUE" | "DUE" | "UPCOMING";

/** Una dosis es "para ahora" desde `graceMin` antes de la hora y hasta `lateMin` después; pasado eso, está atrasada. */
export const DOSE_DUE_WINDOW_MIN = 30;
/** Atrasos más viejos que esto sin registro no cuentan como alerta (se muestran como "sin registro" en la indicación). */
export const DOSE_LOOKBACK_HOURS = 24;
/** Cuánto hacia adelante se muestran las próximas dosis en el tablero. */
export const DOSE_LOOKAHEAD_HOURS = 6;

export function doseState(scheduledFor: Date, now: Date): DoseState {
  const diffMin = (scheduledFor.getTime() - now.getTime()) / 60_000;
  if (diffMin < -DOSE_DUE_WINDOW_MIN) return "OVERDUE";
  if (diffMin <= DOSE_DUE_WINDOW_MIN) return "DUE";
  return "UPCOMING";
}

export interface PendingDose {
  orderId: string;
  scheduledFor: Date;
  state: DoseState;
}

/** Dosis sin resolver de una indicación en la ventana [now − lookback, now + lookahead]. `resolved` = horarios (ms) con fila. */
export function pendingDoses(p: {
  orderId: string;
  startsAt: Date;
  everyHours: number;
  endsAt?: Date | null;
  active: boolean;
  resolved: Set<number>;
  now: Date;
  lookbackHours?: number;
  lookaheadHours?: number;
}): PendingDose[] {
  if (!p.active) return [];
  const from = new Date(p.now.getTime() - (p.lookbackHours ?? DOSE_LOOKBACK_HOURS) * HOUR);
  const to = new Date(p.now.getTime() + (p.lookaheadHours ?? DOSE_LOOKAHEAD_HOURS) * HOUR);
  return scheduleTimes({ startsAt: p.startsAt, everyHours: p.everyHours, from, to, endsAt: p.endsAt })
    .filter((t) => !p.resolved.has(t.getTime()))
    .map((t) => ({ orderId: p.orderId, scheduledFor: t, state: doseState(t, p.now) }));
}

/** ¿Este horario pertenece al cronograma de la indicación? (evita marcar dosis inventadas) */
export function isScheduledTime(p: { startsAt: Date; everyHours: number; endsAt?: Date | null; at: Date }): boolean {
  if (p.at < p.startsAt) return false;
  if (p.endsAt && p.at > p.endsAt) return false;
  const k = (p.at.getTime() - p.startsAt.getTime()) / (p.everyHours * HOUR);
  return Number.isInteger(k);
}

export interface VitalsLike {
  temperatureC?: number | null;
  painScore?: number | null;
  appetite?: string | null;
}

export type VitalsAlert = { kind: "FEVER" | "HYPOTHERMIA" | "PAIN" | "NO_APPETITE"; label: string };

/** Alertas de una evolución: fiebre, hipotermia, dolor intenso o que no come. */
export function vitalsAlerts(v: VitalsLike): VitalsAlert[] {
  const out: VitalsAlert[] = [];
  if (v.temperatureC != null && v.temperatureC >= FEVER_C) out.push({ kind: "FEVER", label: `Fiebre ${v.temperatureC.toLocaleString("es-AR")} °C` });
  if (v.temperatureC != null && v.temperatureC < HYPOTHERMIA_C) out.push({ kind: "HYPOTHERMIA", label: `Hipotermia ${v.temperatureC.toLocaleString("es-AR")} °C` });
  if (v.painScore != null && v.painScore >= 3) out.push({ kind: "PAIN", label: `Dolor ${v.painScore}/4` });
  if (v.appetite === "NONE") out.push({ kind: "NO_APPETITE", label: "No come" });
  return out;
}

/** Dos intervalos [aStart, aEnd) y [bStart, bEnd) se pisan. `null` como fin = abierto (sin fecha de salida). */
export function intervalsOverlap(aStart: Date, aEnd: Date | null, bStart: Date, bEnd: Date | null): boolean {
  const aE = aEnd ? aEnd.getTime() : Infinity;
  const bE = bEnd ? bEnd.getTime() : Infinity;
  return aStart.getTime() < bE && bStart.getTime() < aE;
}

export type StayAction = "admit" | "discharge" | "entry" | "orders" | "charges" | "cancel";

/**
 * Permisos por rol. ADMIN y VET: todo. RECEPTION: solo guardería (ingresar, dar de alta, cargos, cancelar reservas)
 * y, en la evolución, anotaciones de alimentación (y notas en guardería). Nunca indicaciones ni internación.
 */
export function canStay(role: string, kind: StayKind, action: StayAction, entryKind?: StayEntryKind): boolean {
  if (role === "ADMIN" || role === "VET") return true;
  if (role !== "RECEPTION") return false;
  if (action === "orders") return false;
  if (action === "entry") return entryKind === "FEEDING" || (kind === "BOARDING" && entryKind === "NOTE");
  return kind === "BOARDING";
}

/** Resumen de texto del alta que se guarda en la historia clínica. */
export function dischargeEventNotes(p: {
  kind: StayKind;
  reason?: string | null;
  diagnosis?: string | null;
  treatment?: string | null;
  evolution?: string | null;
  homeInstructions?: string | null;
  followUp?: string | null;
  days: string;
}): string {
  const lines = [
    `${p.kind === "HOSPITALIZATION" ? "Internación" : "Guardería"}: ${p.days}.`,
    p.reason ? `Motivo: ${p.reason}` : null,
    p.diagnosis ? `Diagnóstico: ${p.diagnosis}` : null,
    p.treatment ? `Tratamiento: ${p.treatment}` : null,
    p.evolution ? `Evolución: ${p.evolution}` : null,
    p.homeInstructions ? `Indicaciones en casa: ${p.homeInstructions}` : null,
    p.followUp ? `Control: ${p.followUp}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}

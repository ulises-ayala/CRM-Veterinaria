import { z } from "zod";
import { APPOINTMENT_STATUSES } from "./constants";
import { localToInstant } from "./dates";

/** Duración legible: "45 min", "1 h", "1 h 30 min". */
export function durationLabel(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Tono semántico por estado de turno (Badge + bloques de la agenda). */
export const APPT_TONE = { SCHEDULED: "neutral", CONFIRMED: "ok", DONE: "info", NO_SHOW: "warn", CANCELLED: "danger" } as const;

/** Estados que ocupan al profesional (los demás liberan el horario). */
export const BLOCKING_STATUSES = ["SCHEDULED", "CONFIRMED", "DONE"] as const;

export const appointmentSchema = z.object({
  petId: z.string().min(1, "Elegí la mascota"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elegí una fecha"),
  time: z.string().regex(/^\d{1,2}:\d{2}$/, "Elegí una hora"),
  durationMin: z
    .string()
    .or(z.number())
    .transform((v, ctx) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 5 || n > 480) {
        ctx.addIssue({ code: "custom", message: "La duración tiene que estar entre 5 minutos y 8 horas" });
        return z.NEVER;
      }
      return n;
    }),
  reason: z.string().trim().min(2, "Contá brevemente el motivo").max(120, "Máximo 120 caracteres"),
  staffUserId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null)),
  serviceTypeId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null)),
  allowOverlap: z.preprocess((v) => v === "1" || v === "true" || v === true, z.boolean()),
});

export const appointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);

export function parseAppointmentStart(date: string, time: string, timeZone: string): Date | null {
  return localToInstant(date, time, timeZone);
}

/** Intervalos que se pisan (extremos que se tocan NO se pisan). */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

export interface LaneItem {
  id: string;
  start: number; // minutos
  end: number;
}

/**
 * Reparte turnos que se pisan en "carriles" lado a lado (calendario semanal).
 * Devuelve para cada id su carril y la cantidad de carriles de su grupo de solapamiento.
 */
export function assignLanes(items: LaneItem[]): Map<string, { lane: number; lanes: number }> {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out = new Map<string, { lane: number; lanes: number }>();
  let group: { item: LaneItem; lane: number }[] = [];
  let groupEnd = -1;
  let laneEnds: number[] = [];

  const flush = () => {
    for (const g of group) out.set(g.item.id, { lane: g.lane, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (group.length > 0 && item.start >= groupEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    group.push({ item, lane });
    groupEnd = Math.max(groupEnd, item.end);
  }
  flush();
  return out;
}

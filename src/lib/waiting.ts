import {
  ACTIVE_TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from "./constants";

/** Transiciones válidas de un turno en la sala. DONE y LEFT son finales. */
export const TICKET_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  WAITING: ["CALLED", "IN_PROGRESS", "LEFT"],
  CALLED: ["WAITING", "IN_PROGRESS", "LEFT"],
  IN_PROGRESS: ["READY_TO_PAY", "DONE", "LEFT"],
  READY_TO_PAY: ["DONE", "LEFT"],
  DONE: [],
  LEFT: [],
};

export function canTransition(from: string, to: string): boolean {
  return (TICKET_TRANSITIONS[from as TicketStatus] as readonly string[] | undefined)?.includes(to) ?? false;
}

export function isActiveTicket(status: string): boolean {
  return (ACTIVE_TICKET_STATUSES as readonly string[]).includes(status);
}

export interface QueueItem {
  id: string;
  priority: string;
  arrivedAt: Date | number;
}

const ms = (d: Date | number) => (typeof d === "number" ? d : d.getTime());

/** Cola: urgentes primero; dentro de cada prioridad, el que llegó antes (desempate por id para que sea estable). */
export function compareQueue(a: QueueItem, b: QueueItem): number {
  const pa = a.priority === "URGENT" ? 0 : 1;
  const pb = b.priority === "URGENT" ? 0 : 1;
  if (pa !== pb) return pa - pb;
  return ms(a.arrivedAt) - ms(b.arrivedAt) || a.id.localeCompare(b.id);
}

export function sortQueue<T extends QueueItem>(items: T[]): T[] {
  return [...items].sort(compareQueue);
}

/** Minutos desde la llegada (nunca negativo). */
export function waitMinutes(arrivedAt: Date | number, now: Date | number = new Date()): number {
  return Math.max(Math.floor((ms(now) - ms(arrivedAt)) / 60_000), 0);
}

export type WaitTone = "ok" | "warn" | "danger";
/** Espera larga: 15 min = atención, 30 min = crítica (los urgentes, la mitad). */
export function waitTone(minutes: number, priority: TicketPriority | string = "NORMAL"): WaitTone {
  const k = priority === "URGENT" ? 0.5 : 1;
  if (minutes >= 30 * k) return "danger";
  if (minutes >= 15 * k) return "warn";
  return "ok";
}

export function waitLabel(minutes: number): string {
  if (minutes < 1) return "recién llegó";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Turno de la sala serializado para el cliente (sin Dates, sin datos de más). */
export interface TicketView {
  id: string;
  petId: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  ownerId: string | null;
  ownerName: string | null;
  area: string;
  serviceName: string | null;
  serviceColor: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  arrivedAt: string; // ISO
  calledAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  staffId: string | null;
  staffName: string | null;
  /** Profesional del turno de la agenda (para "Mi cola"). */
  apptStaffId: string | null;
  apptTime: string | null; // "HH:mm"
  apptId: string | null;
  note: string | null;
  messageCount: number;
  unread: number;
  lastMessage: { author: string; body: string } | null;
  /** Comanda o preventa abierta de la mascota (para ir a cobrar). */
  pendingSaleId: string | null;
}

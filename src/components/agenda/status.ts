import { Ban, CalendarClock, CheckCheck, CircleCheck, UserX } from "lucide-react";
import type { AppointmentStatus } from "@/lib/constants";

export const STATUS_ICON = {
  SCHEDULED: CalendarClock,
  CONFIRMED: CircleCheck,
  DONE: CheckCheck,
  NO_SHOW: UserX,
  CANCELLED: Ban,
} as const;

/** Bloques del calendario por estado: fondo suave + texto "-ink" (contraste AA) + borde del mismo tono. */
export const BLOCK_STYLE: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-brand-100 text-brand-800 border-brand-300 hover:bg-brand-200",
  CONFIRMED: "bg-ok-soft text-ok-ink border-ok/40 hover:bg-[oklch(0.93_0.05_155)]",
  DONE: "bg-info-soft text-info-ink border-info-ink/25 hover:bg-[oklch(0.93_0.04_290)]",
  NO_SHOW: "bg-warn-soft text-warn-ink border-warn/50 hover:bg-[oklch(0.94_0.07_88)]",
  CANCELLED: "bg-danger-soft/70 text-danger-ink border-danger/25 opacity-80 hover:opacity-100",
};

/** Punto de color del estado (listas, segmentos). */
export const DOT_STYLE: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-brand",
  CONFIRMED: "bg-ok",
  DONE: "bg-info-ink",
  NO_SHOW: "bg-warn",
  CANCELLED: "bg-danger",
};

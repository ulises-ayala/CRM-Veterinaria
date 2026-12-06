import { CheckCheck, Hourglass, LogOut, Megaphone, Receipt, Stethoscope } from "lucide-react";
import type { TicketStatus } from "@/lib/constants";

export const TICKET_ICON = {
  WAITING: Hourglass,
  CALLED: Megaphone,
  IN_PROGRESS: Stethoscope,
  READY_TO_PAY: Receipt,
  DONE: CheckCheck,
  LEFT: LogOut,
} as const;

export const TICKET_TONE: Record<TicketStatus, "neutral" | "brand" | "apricot" | "info" | "ok" | "warn"> = {
  WAITING: "neutral",
  CALLED: "apricot",
  IN_PROGRESS: "brand",
  READY_TO_PAY: "info",
  DONE: "ok",
  LEFT: "warn",
};

/** Contador de espera: color + ícono + texto (nunca solo color). */
export const WAIT_STYLE = {
  ok: "text-ink-3",
  warn: "bg-warn-soft text-warn-ink",
  danger: "bg-danger-soft text-danger-ink",
} as const;

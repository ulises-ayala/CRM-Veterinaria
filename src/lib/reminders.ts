import { diffInDays } from "./dates";

export type Urgency = "OVERDUE" | "SOON" | "FUTURE";

/** Urgencia derivada (no se guarda). Solo aplica a PENDING / NOTIFIED. */
export function reminderUrgency(dueDate: Date, today: Date, leadDays: number): Urgency {
  const d = diffInDays(dueDate, today);
  if (d < 0) return "OVERDUE";
  if (d <= leadDays) return "SOON";
  return "FUTURE";
}

export const URGENCY_LABEL: Record<Urgency, string> = {
  OVERDUE: "Vencido",
  SOON: "Esta semana",
  FUTURE: "Próximo",
};

export function isOpenReminder(status: string) {
  return status === "PENDING" || status === "NOTIFIED";
}

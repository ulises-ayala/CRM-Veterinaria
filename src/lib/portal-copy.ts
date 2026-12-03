import { diffInDays, formatDate, relativeDays } from "./dates";
import { reminderUrgency } from "./reminders";

export type PortalTone = "ok" | "warn" | "danger" | "neutral";

export interface PortalStatus {
  tone: PortalTone;
  headline: string;
  detail: string | null;
}

interface OpenReminder {
  title: string;
  dueDate: Date;
}

/** "en 5 días" → "dentro de 5 días"; mantiene hoy / mañana / ayer. */
function when(date: Date, today: Date): string {
  const n = diffInDays(date, today);
  if (n > 1) return `dentro de ${n} días`;
  return relativeDays(date, today);
}

/**
 * Estado sanitario de una mascota en lenguaje cálido (sin jerga) para el portal.
 * `reminders` son solo los abiertos (PENDING/NOTIFIED), ordenados por fecha.
 */
export function petStatus(petName: string, reminders: OpenReminder[], today: Date, leadDays: number): PortalStatus {
  const sorted = [...reminders].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  const overdue = sorted.filter((r) => reminderUrgency(r.dueDate, today, leadDays) === "OVERDUE");
  if (overdue.length > 0) {
    const first = overdue[0];
    const extra = overdue.length > 1 ? ` y ${overdue.length - 1} más` : "";
    return {
      tone: "danger",
      headline: `A ${petName} le toca: ${first.title}${extra}`,
      detail: `Era para el ${formatDate(first.dueDate)}. Escribinos y le damos turno.`,
    };
  }
  const soon = sorted.filter((r) => reminderUrgency(r.dueDate, today, leadDays) === "SOON");
  if (soon.length > 0) {
    const first = soon[0];
    return {
      tone: "warn",
      headline: `${petName} tiene pronto: ${first.title}`,
      detail: `Le toca el ${formatDate(first.dueDate)} (${when(first.dueDate, today)}).`,
    };
  }
  if (sorted.length > 0) {
    const first = sorted[0];
    return {
      tone: "ok",
      headline: `${petName} está al día`,
      detail: `Lo próximo: ${first.title}, el ${formatDate(first.dueDate)}.`,
    };
  }
  return { tone: "ok", headline: `${petName} está al día`, detail: "No tiene nada pendiente por ahora." };
}

export function greeting(firstName: string, hour: number): string {
  const part = hour < 6 ? "Hola" : hour < 13 ? "Buen día" : hour < 20 ? "Buenas tardes" : "Buenas noches";
  return `${part}, ${firstName}`;
}

/** Peso legible: las mascotas chiquitas (aves, roedores) se pesan en gramos. */
export function petWeightLabel(kg: number): string {
  if (kg < 1) return `${Math.round(kg * 1000)} g`;
  return `${kg.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
}

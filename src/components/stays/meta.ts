import { BedDouble, Bone, ClipboardList, Eye, FileText, HeartPulse, Pill, Utensils } from "lucide-react";
import type { DoseState } from "@/lib/stays";
import type { StayEntryKind } from "@/lib/constants";

/** Íconos y tonos compartidos por las pantallas de internación y guardería. */
export const ENTRY_ICON: Record<StayEntryKind, typeof HeartPulse> = {
  NOTE: FileText,
  VITALS: HeartPulse,
  MEDICATION: Pill,
  FEEDING: Utensils,
  OBSERVATION: Eye,
};

export const KIND_ICON = { HOSPITALIZATION: BedDouble, BOARDING: Bone } as const;
export const PLAN_ICON = ClipboardList;

/** Estilo de la hora de una dosis: atrasada = rojo, ahora = ámbar, próxima = neutro. Siempre con texto además del color. */
export const DOSE_STYLE: Record<DoseState, string> = {
  OVERDUE: "bg-danger-soft text-danger-ink",
  DUE: "bg-warn-soft text-warn-ink",
  UPCOMING: "bg-sunken text-ink-2",
};
export const DOSE_LABEL: Record<DoseState, string> = { OVERDUE: "Atrasada", DUE: "Para ahora", UPCOMING: "Próxima" };

export function relativeMinutes(ms: number, now: number): string {
  const diff = Math.round((ms - now) / 60_000);
  const abs = Math.abs(diff);
  const text = abs < 60 ? `${abs} min` : abs < 60 * 48 ? `${Math.floor(abs / 60)} h${abs % 60 ? ` ${abs % 60} min` : ""}` : `${Math.floor(abs / 1440)} días`;
  if (abs < 2) return "ahora";
  return diff < 0 ? `hace ${text}` : `en ${text}`;
}

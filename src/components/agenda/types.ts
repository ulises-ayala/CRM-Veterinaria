import type { AppointmentStatus } from "@/lib/constants";

/** Turno serializado para el cliente (sin Dates). Las horas son locales de la clínica. */
export interface ApptData {
  id: string;
  petId: string;
  petName: string;
  species: string;
  photoUrl: string | null;
  ownerId: string | null;
  ownerName: string | null;
  date: string; // yyyy-MM-dd
  time: string; // HH:mm
  endTime: string; // HH:mm
  startMin: number;
  durationMin: number;
  reason: string;
  status: AppointmentStatus;
  staffId: string | null;
  staffName: string | null;
  waHref: string | null;
  waMessage: string;
  /** Cuántos avisos se registraron para este turno. */
  notices: number;
}

export interface AgendaDay {
  key: string; // yyyy-MM-dd
  weekday: string; // "lun"
  dayNum: string; // "3"
  long: string; // "jueves 3 de diciembre"
  isToday: boolean;
}

export interface AgendaEventType {
  id: string;
  name: string;
  category: string;
  repeatEveryDays: number | null;
  species: string | null;
}

export interface StaffOption {
  id: string;
  name: string;
}

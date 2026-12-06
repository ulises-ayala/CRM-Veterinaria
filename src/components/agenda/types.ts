import type { AppointmentStatus, TicketStatus } from "@/lib/constants";
import type { BusinessHours } from "@/lib/business-hours";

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
  serviceTypeId: string | null;
  serviceName: string | null;
  serviceColor: string | null;
  area: string | null;
  /** Se mandó el aviso automático por email. */
  emailNotified: boolean;
  /** Respuesta del dueño desde el link del email. */
  ownerResponse: "CONFIRMED" | "CANCELLED" | null;
  /** Es un turno de hoy. */
  isToday: boolean;
  /** Estado del ingreso activo en la sala (null = todavía no llegó). */
  ticketStatus: TicketStatus | null;
}

/** Tipo de servicio para elegir al agendar. */
export interface ServiceTypeOption {
  id: string;
  name: string;
  area: string;
  color: string;
  durationMin: number;
}

export type { BusinessHours };

/** Columna de la grilla horaria (un día, o un profesional dentro de un día). */
export interface GridColumn {
  key: string;
  /** Nombre accesible de la columna ("Dra. Ledesma", "jueves 3 de diciembre"). */
  label: string;
  date: string;
  /** Profesional de la columna: undefined = columna de día (semana); null = "Sin asignar". */
  staffId?: string | null;
  items: ApptData[];
  isToday: boolean;
  /** Horario de atención de ese día (null = cerrado). */
  open: { open: number; close: number } | null;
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

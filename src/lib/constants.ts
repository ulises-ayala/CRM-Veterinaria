export const SPECIES = ["DOG", "CAT", "BIRD", "RABBIT", "RODENT", "REPTILE", "OTHER"] as const;
export type Species = (typeof SPECIES)[number];
export const SPECIES_LABEL: Record<Species, string> = {
  DOG: "Perro",
  CAT: "Gato",
  BIRD: "Ave",
  RABBIT: "Conejo",
  RODENT: "Roedor",
  REPTILE: "Reptil",
  OTHER: "Otro",
};
export const SPECIES_PLURAL: Record<Species, string> = {
  DOG: "Perros",
  CAT: "Gatos",
  BIRD: "Aves",
  RABBIT: "Conejos",
  RODENT: "Roedores",
  REPTILE: "Reptiles",
  OTHER: "Otros",
};

export const SEXES = ["MALE", "FEMALE"] as const;
export type Sex = (typeof SEXES)[number];
export const SEX_LABEL: Record<Sex, string> = { MALE: "Macho", FEMALE: "Hembra" };

export const ROLES = ["ADMIN", "VET", "RECEPTION"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administración",
  VET: "Veterinaria/o",
  RECEPTION: "Recepción",
};

export const EVENT_CATEGORIES = [
  "VACCINE",
  "DEWORMING",
  "CONSULT",
  "SURGERY",
  "GROOMING",
  "CHECKUP",
  "OTHER",
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];
export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = {
  VACCINE: "Vacunas",
  DEWORMING: "Desparasitación",
  CONSULT: "Consultas",
  SURGERY: "Cirugías",
  GROOMING: "Estética",
  CHECKUP: "Controles",
  OTHER: "Otros",
};

export const REMINDER_STATUSES = ["PENDING", "NOTIFIED", "DONE", "CANCELLED"] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];
export const REMINDER_STATUS_LABEL: Record<ReminderStatus, string> = {
  PENDING: "Pendiente",
  NOTIFIED: "Avisado",
  DONE: "Cumplido",
  CANCELLED: "Cancelado",
};

export const APPOINTMENT_STATUSES = ["SCHEDULED", "CONFIRMED", "DONE", "NO_SHOW", "CANCELLED"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  SCHEDULED: "Agendado",
  CONFIRMED: "Confirmado",
  DONE: "Atendido",
  NO_SHOW: "No vino",
  CANCELLED: "Cancelado",
};

export const NOTIFICATION_CHANNELS = ["EMAIL", "WHATSAPP", "IN_APP"] as const;
export type NotificationChannelName = (typeof NOTIFICATION_CHANNELS)[number];

export const DEFAULT_TIMEZONE = "America/Argentina/Buenos_Aires";
export const DEFAULT_LEAD_DAYS = 7;

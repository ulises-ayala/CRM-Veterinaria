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
  "STUDY",
  "HOSPITALIZATION",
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
  STUDY: "Estudios",
  HOSPITALIZATION: "Internación y guardería",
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

export const PAYMENT_CATEGORIES = [
  "CONSULTATION",
  "VACCINATION",
  "SURGERY",
  "HOSPITALIZATION",
  "LAB",
  "GROOMING",
  "PETSHOP",
  "MEDICATION",
  "OTHER",
] as const;
export type PaymentCategory = (typeof PAYMENT_CATEGORIES)[number];
export const PAYMENT_CATEGORY_LABEL: Record<PaymentCategory, string> = {
  CONSULTATION: "Consulta",
  VACCINATION: "Vacunación",
  SURGERY: "Cirugía",
  HOSPITALIZATION: "Internación",
  LAB: "Análisis y estudios",
  GROOMING: "Peluquería y baño",
  PETSHOP: "Petshop",
  MEDICATION: "Medicamentos",
  OTHER: "Otro",
};

export const PAYMENT_METHODS = ["CASH", "TRANSFER", "DEBIT", "CREDIT", "MERCADOPAGO", "OTHER"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Efectivo",
  TRANSFER: "Transferencia",
  DEBIT: "Débito",
  CREDIT: "Crédito",
  MERCADOPAGO: "Mercado Pago",
  OTHER: "Otro",
};

// Adjuntos de la historia clínica
export const ATTACHMENT_KINDS = ["IMAGE", "DOCUMENT", "VIDEO", "AUDIO"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];
export const ATTACHMENT_KIND_LABEL: Record<AttachmentKind, string> = {
  IMAGE: "Imagen",
  DOCUMENT: "Documento",
  VIDEO: "Video",
  AUDIO: "Audio",
};
const MB = 1024 * 1024;
export const ATTACHMENT_MAX_BYTES: Record<AttachmentKind, number> = {
  IMAGE: 15 * MB,
  DOCUMENT: 20 * MB,
  AUDIO: 20 * MB,
  VIDEO: 100 * MB,
};
export const ATTACHMENTS_PER_EVENT_MAX = 20;
/** Valor de `accept` para los selectores de archivos. */
export const ATTACHMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,application/pdf,.pdf,.doc,.docx,.xls,.xlsx,.odt,.ods,.txt,.csv,video/mp4,video/quicktime,video/webm,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm,.mp3,.m4a,.wav,.ogg";

// Segmentos de clientes: paleta cerrada (evita colores arbitrarios desde el cliente)
export const SEGMENT_COLORS = ["#4aa8e8", "#16a34a", "#d97706", "#dc2626", "#7c3aed", "#db2777", "#0d9488", "#64748b"] as const;

// ───────────────────────── Fase 11: catálogo, ventas, compras y stock ─────────────────────────
export const PRODUCT_KINDS = ["PRODUCT", "SERVICE"] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];
export const PRODUCT_KIND_LABEL: Record<ProductKind, string> = { PRODUCT: "Producto", SERVICE: "Servicio" };

export const PRICE_MODES = ["FIXED", "OPEN"] as const;
export type PriceMode = (typeof PRICE_MODES)[number];
export const DESCRIPTION_MODES = ["FIXED", "OPEN"] as const;
export type DescriptionMode = (typeof DESCRIPTION_MODES)[number];
export const UNIT_MODES = ["UNIT", "FRACTIONAL"] as const;
export type UnitMode = (typeof UNIT_MODES)[number];
export const UNIT_LABELS = ["u", "kg", "g", "l", "ml", "m"] as const;

export const SALE_STATUSES = ["OPEN", "COMPLETED", "VOIDED", "CANCELLED"] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];
export const SALE_STATUS_LABEL: Record<SaleStatus, string> = {
  OPEN: "Por cobrar",
  COMPLETED: "Cobrada",
  VOIDED: "Anulada",
  CANCELLED: "Descartada",
};
export const SALE_SOURCES = ["COUNTER", "ORDER", "PRESALE", "STAY"] as const;
export type SaleSource = (typeof SALE_SOURCES)[number];
export const SALE_SOURCE_LABEL: Record<SaleSource, string> = { COUNTER: "Mostrador", ORDER: "Comanda", PRESALE: "Preventa", STAY: "Internación" };

export const STOCK_MOVEMENT_TYPES = ["INITIAL", "PURCHASE", "SALE", "VOID", "RETURN", "ADJUSTMENT", "LOSS"] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];
export const STOCK_MOVEMENT_LABEL: Record<StockMovementType, string> = {
  INITIAL: "Stock inicial",
  PURCHASE: "Compra",
  SALE: "Venta",
  VOID: "Venta anulada",
  RETURN: "Devolución",
  ADJUSTMENT: "Ajuste",
  LOSS: "Pérdida o vencimiento",
};

/** Categoría de cobro por defecto según el tipo de ítem (el análisis de Cobros la usa). */
export const DEFAULT_PAYMENT_CATEGORY: Record<ProductKind, PaymentCategory> = { PRODUCT: "PETSHOP", SERVICE: "CONSULTATION" };

/** Topes de dinero y cantidad (evitan errores de tipeo y desbordes). */
export const MAX_PRICE_CENTS = 10_000_000_00; // $ 10.000.000 por unidad
export const MAX_QTY_MILLI = 100_000_000; // 100.000 unidades por renglón

// ───────────────────────── Caja y cuentas corrientes (Fase 12) ─────────────────────────

/** Concepto de un egreso. SUPPLIER = pagos a proveedores (nacen de una compra o de la cuenta del proveedor). */
export const EXPENSE_CATEGORIES = ["SUPPLIER", "RENT", "SALARIES", "UTILITIES", "TAXES", "SUPPLIES", "MAINTENANCE", "MARKETING", "OTHER"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  SUPPLIER: "Mercadería y proveedores",
  RENT: "Alquiler",
  SALARIES: "Sueldos y cargas",
  UTILITIES: "Servicios (luz, gas, internet)",
  TAXES: "Impuestos y tasas",
  SUPPLIES: "Insumos",
  MAINTENANCE: "Mantenimiento",
  MARKETING: "Publicidad",
  OTHER: "Otros gastos",
};
/** Conceptos que se cargan a mano (SUPPLIER se carga desde Compras o desde la cuenta del proveedor). */
export const MANUAL_EXPENSE_CATEGORIES = EXPENSE_CATEGORIES.filter((c) => c !== "SUPPLIER");
/** Conceptos que puede cargar quien no administra (recepción y veterinaria): gastos chicos del día a día. */
export const FRONTDESK_EXPENSE_CATEGORIES: readonly ExpenseCategory[] = ["SUPPLIES", "MAINTENANCE", "UTILITIES", "MARKETING", "OTHER"];

/** Tope por egreso: $ 100.000.000. */
export const MAX_EXPENSE_CENTS = 100_000_000 * 100;

// ───────────────────────── Turnos y sala de espera (Fase 13) ─────────────────────────

/** Áreas de servicio: agrupan los tipos de servicio, filtran la agenda y definen las colas de la sala de espera. */
export const SERVICE_AREAS = ["CONSULT", "VACCINATION", "SURGERY", "GROOMING", "BATH", "IMAGING", "LAB", "OTHER"] as const;
export type ServiceArea = (typeof SERVICE_AREAS)[number];
export const SERVICE_AREA_LABEL: Record<ServiceArea, string> = {
  CONSULT: "Consulta",
  VACCINATION: "Vacunación",
  SURGERY: "Cirugía",
  GROOMING: "Peluquería",
  BATH: "Baño",
  IMAGING: "Radiología y ecografía",
  LAB: "Laboratorio",
  OTHER: "Otros",
};

/** Color de un tipo de servicio: paleta cerrada de tokens (nunca un hex arbitrario). */
export const SERVICE_COLORS = ["brand", "apricot", "ok", "info", "warn", "danger", "slate"] as const;
export type ServiceColor = (typeof SERVICE_COLORS)[number];
export const SERVICE_COLOR_LABEL: Record<ServiceColor, string> = {
  brand: "Celeste",
  apricot: "Durazno",
  ok: "Verde",
  info: "Índigo",
  warn: "Ámbar",
  danger: "Rojo",
  slate: "Gris",
};

/** Estados de un turno en la sala de espera. */
export const TICKET_STATUSES = ["WAITING", "CALLED", "IN_PROGRESS", "READY_TO_PAY", "DONE", "LEFT"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  WAITING: "En espera",
  CALLED: "Llamado",
  IN_PROGRESS: "En atención",
  READY_TO_PAY: "Para cobrar",
  DONE: "Terminó",
  LEFT: "Se fue",
};
/** Los que siguen ocupando un lugar en la sala. */
export const ACTIVE_TICKET_STATUSES = ["WAITING", "CALLED", "IN_PROGRESS", "READY_TO_PAY"] as const;

export const TICKET_PRIORITIES = ["NORMAL", "URGENT"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];
export const TICKET_PRIORITY_LABEL: Record<TicketPriority, string> = { NORMAL: "Normal", URGENT: "Urgente" };

/** Anticipación del aviso automático de turnos (horas). */
export const NOTICE_LEAD_OPTIONS = [2, 4, 12, 24, 48, 72] as const;
export const DEFAULT_NOTICE_LEAD_HOURS = 24;

// ───────────────────────── Internación y guardería (Fase 14) ─────────────────────────

export const STAY_KINDS = ["HOSPITALIZATION", "BOARDING"] as const;
export type StayKind = (typeof STAY_KINDS)[number];
export const STAY_KIND_LABEL: Record<StayKind, string> = { HOSPITALIZATION: "Internación", BOARDING: "Guardería" };

/** RESERVED = reserva futura de guardería; ACTIVE = el paciente está en la clínica. */
export const STAY_STATUSES = ["RESERVED", "ACTIVE", "DISCHARGED", "CANCELLED"] as const;
export type StayStatus = (typeof STAY_STATUSES)[number];
export const STAY_STATUS_LABEL: Record<StayStatus, string> = { RESERVED: "Reservada", ACTIVE: "En curso", DISCHARGED: "Con alta", CANCELLED: "Cancelada" };

export const KENNEL_AREAS = ["HOSPITAL", "ISOLATION", "BOARDING"] as const;
export type KennelArea = (typeof KENNEL_AREAS)[number];
export const KENNEL_AREA_LABEL: Record<KennelArea, string> = { HOSPITAL: "Internación", ISOLATION: "Aislamiento", BOARDING: "Guardería" };
export const KENNEL_SIZES = ["S", "M", "L"] as const;
export type KennelSize = (typeof KENNEL_SIZES)[number];
export const KENNEL_SIZE_LABEL: Record<KennelSize, string> = { S: "Chica", M: "Mediana", L: "Grande" };

export const STAY_ENTRY_KINDS = ["NOTE", "VITALS", "MEDICATION", "FEEDING", "OBSERVATION"] as const;
export type StayEntryKind = (typeof STAY_ENTRY_KINDS)[number];
export const STAY_ENTRY_KIND_LABEL: Record<StayEntryKind, string> = { NOTE: "Nota", VITALS: "Signos vitales", MEDICATION: "Medicación", FEEDING: "Alimentación", OBSERVATION: "Observación" };

export const MUCOUS_VALUES = ["PINK", "PALE", "CONGESTED", "ICTERIC", "CYANOTIC"] as const;
export const MUCOUS_LABEL: Record<(typeof MUCOUS_VALUES)[number], string> = { PINK: "Rosadas", PALE: "Pálidas", CONGESTED: "Congestivas", ICTERIC: "Ictéricas", CYANOTIC: "Cianóticas" };
export const HYDRATION_VALUES = ["NORMAL", "MILD", "MODERATE", "SEVERE"] as const;
export const HYDRATION_LABEL: Record<(typeof HYDRATION_VALUES)[number], string> = { NORMAL: "Normal", MILD: "Deshidratación leve", MODERATE: "Deshidratación moderada", SEVERE: "Deshidratación grave" };
export const APPETITE_VALUES = ["NORMAL", "INCREASED", "REDUCED", "NONE"] as const;
export const APPETITE_LABEL: Record<(typeof APPETITE_VALUES)[number], string> = { NORMAL: "Normal", INCREASED: "Aumentado", REDUCED: "Disminuido", NONE: "No come" };
export const PAIN_LABEL = ["Sin dolor", "Leve", "Moderado", "Intenso", "Insoportable"] as const;

export const ORDER_ROUTES = ["ORAL", "IV", "IM", "SC", "TOPICAL", "OTHER"] as const;
export type OrderRoute = (typeof ORDER_ROUTES)[number];
export const ORDER_ROUTE_LABEL: Record<OrderRoute, string> = { ORAL: "Oral", IV: "Intravenosa", IM: "Intramuscular", SC: "Subcutánea", TOPICAL: "Tópica", OTHER: "Otra" };
/** Frecuencias habituales (horas) para el selector rápido. */
export const ORDER_FREQUENCIES = [4, 6, 8, 12, 24] as const;

/** Nombres de los tipos de evento que se crean solos al dar el alta. */
export const STAY_EVENT_TYPE_NAME: Record<StayKind, string> = { HOSPITALIZATION: "Internación", BOARDING: "Guardería" };

/** Signos vitales fuera de rango que disparan una alerta en el tablero (adultos de perro/gato). */
export const FEVER_C = 39.5;
export const HYPOTHERMIA_C = 37.5;

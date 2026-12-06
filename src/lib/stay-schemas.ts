import { z } from "zod";
import {
  APPETITE_VALUES,
  HYDRATION_VALUES,
  MUCOUS_VALUES,
  ORDER_ROUTES,
  PAYMENT_METHODS,
  STAY_ENTRY_KINDS,
  STAY_KINDS,
} from "./constants";
import { saleLineSchema } from "./catalog-schemas";
import { dateInput } from "./schemas";

const id = z.string().min(1).max(60);
const opt = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .nullish()
    .transform((v) => (v ? v : null));
const optId = z
  .string()
  .max(60)
  .nullish()
  .transform((v) => (v ? v : null));
const optDate = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null));
const num = (label: string) =>
  z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v, ctx) => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number(v.replace(",", "."));
      if (!Number.isFinite(n)) {
        ctx.addIssue({ code: "custom", message: `${label}: ingresá un número` });
        return z.NEVER;
      }
      return n;
    });

export const admitSchema = z.object({
  petId: id,
  kind: z.enum(STAY_KINDS, { message: "Elegí internación o guardería" }),
  reserve: z.boolean().default(false),
  kennelId: optId,
  /** yyyy-MM-dd y HH:mm en la zona de la clínica. Vacío = ahora. */
  admittedDate: optDate,
  admittedTime: optDate,
  expectedDate: optDate,
  expectedTime: optDate,
  reason: opt(300),
  diagnosis: opt(300),
  responsibleId: optId,
  dailyRateProductId: optId,
  foodPlan: opt(400),
  belongings: opt(400),
  emergencyContact: opt(200),
  notes: opt(600),
  ticketId: optId,
});

export const updateStaySchema = z.object({
  kennelId: optId.optional(),
  expectedDate: optDate.optional(),
  expectedTime: optDate.optional(),
  reason: opt(300).optional(),
  diagnosis: opt(300).optional(),
  responsibleId: optId.optional(),
  dailyRateProductId: optId.optional(),
  foodPlan: opt(400).optional(),
  belongings: opt(400).optional(),
  emergencyContact: opt(200).optional(),
  notes: opt(600).optional(),
});

export const entrySchema = z.object({
  kind: z.enum(STAY_ENTRY_KINDS, { message: "Elegí el tipo de anotación" }),
  text: opt(2000),
  temperatureC: num("Temperatura"),
  heartRate: num("Frecuencia cardíaca"),
  respRate: num("Frecuencia respiratoria"),
  weightKg: num("Peso"),
  painScore: num("Dolor"),
  mucous: z.enum(MUCOUS_VALUES).nullish().transform((v) => v ?? null),
  hydration: z.enum(HYDRATION_VALUES).nullish().transform((v) => v ?? null),
  appetite: z.enum(APPETITE_VALUES).nullish().transform((v) => v ?? null),
  visibleToOwner: z.boolean().default(false),
  /** Hora de la anotación (HH:mm de hoy); vacío = ahora. */
  time: optDate,
});

export const orderSchema = z.object({
  drug: z.string().trim().min(1, "Ingresá el fármaco").max(120),
  dose: z.string().trim().min(1, "Ingresá la dosis").max(120),
  route: z.enum(ORDER_ROUTES, { message: "Elegí la vía" }),
  everyHours: z.number().int("Ingresá horas enteras").min(1, "Mínimo 1 hora").max(168, "Máximo 168 horas"),
  productId: optId,
  notes: opt(300),
  /** Primera dosis: HH:mm de hoy; vacío = ahora. */
  firstTime: optDate,
  endDate: optDate,
});

export const doseSchema = z.object({
  orderId: id,
  scheduledFor: z.number().int().positive(),
  skippedReason: z.string().trim().max(200).nullish(),
  charge: z.boolean().default(false),
});

export const stayChargesSchema = z.object({ lines: z.array(saleLineSchema).max(200) });

export const dischargeSchema = z.object({
  dischargedDate: optDate,
  dischargedTime: optDate,
  diagnosis: opt(600),
  treatment: opt(2000),
  evolution: opt(3000),
  homeInstructions: opt(2000),
  followUpDate: z
    .string()
    .nullish()
    .transform((v, ctx) => {
      if (!v) return null;
      const r = dateInput.safeParse(v);
      if (!r.success) {
        ctx.addIssue({ code: "custom", message: "La fecha de control no es válida" });
        return z.NEVER;
      }
      return r.data;
    }),
  payments: z
    .array(z.object({ method: z.enum(PAYMENT_METHODS), amountCents: z.number().int().min(1).max(100_000_000_000) }))
    .max(8)
    .default([]),
});

export const kennelSchema = z.object({
  name: z.string().trim().min(1, "Ingresá el nombre").max(40, "Máximo 40 caracteres"),
  area: z.string(),
  size: z.string(),
  active: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});

import { z } from "zod";
import { EVENT_CATEGORIES, PAYMENT_CATEGORIES, PAYMENT_METHODS, SEXES, SPECIES } from "./constants";
import { parseAmountToCents } from "./money";
import { parseDateInput } from "./dates";

const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : null));

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.string().email().safeParse(v).success, "Ingresá un email válido");

export const dateInput = z
  .string()
  .min(1, "Elegí una fecha")
  .transform((v, ctx) => {
    const d = parseDateInput(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Fecha inválida" });
      return z.NEVER;
    }
    return d;
  });

const optionalDateInput = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = parseDateInput(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Fecha inválida" });
      return z.NEVER;
    }
    return d;
  });

const optionalNumber = (min: number, max: number, label: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v || !v.trim()) return null;
      const n = Number(v.replace(",", "."));
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `${label} inválido` });
        return z.NEVER;
      }
      return n;
    });

export const ownerSchema = z.object({
  firstName: z.string().trim().min(1, "Ingresá el nombre").max(60),
  lastName: z.string().trim().min(1, "Ingresá el apellido").max(60),
  dni: optionalText(20),
  email: optionalEmail,
  phone: optionalText(30),
  address: optionalText(150),
  locality: optionalText(60),
  notes: optionalText(1000),
  referredByName: optionalText(80),
  referredByClinic: optionalText(80),
  referredByPhone: optionalText(30),
  referredByEmail: optionalEmail,
});

export const petSchema = z.object({
  name: z.string().trim().min(1, "Ingresá el nombre").max(60),
  species: z.enum(SPECIES, { message: "Elegí la especie" }),
  breed: optionalText(60),
  sex: z.enum(SEXES, { message: "Elegí el sexo" }),
  birthDate: optionalDateInput,
  neutered: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  deceased: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  adopted: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  adoptedAt: optionalDateInput,
  color: optionalText(40),
  microchip: optionalText(30),
  notes: optionalText(1000),
}).transform((p) => ({ ...p, adoptedAt: p.adopted ? p.adoptedAt : null }));

export const eventSchema = z.object({
  petId: z.string().min(1),
  eventTypeId: z.string().min(1, "Elegí el tipo de evento"),
  date: dateInput,
  weightKg: optionalNumber(0.01, 250, "Peso"),
  batch: optionalText(40),
  notes: optionalText(1000),
});

export const manualReminderSchema = z.object({
  petId: z.string().min(1, "Elegí la mascota"),
  title: z.string().trim().min(2, "Escribí qué hay que recordar").max(100),
  dueDate: dateInput,
  notes: optionalText(500),
});

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : null));

/** Cobro. `amount` es lo que escribe la persona ("25000", "25.000", "25.000,50"); sale en centavos. */
export const paymentSchema = z.object({
  amount: z
    .string()
    .min(1, "Ingresá el monto")
    .transform((v, ctx) => {
      const cents = parseAmountToCents(v);
      if (cents === null || cents <= 0) {
        ctx.addIssue({ code: "custom", message: "Ingresá un monto válido, por ejemplo 25.000" });
        return z.NEVER;
      }
      return cents;
    }),
  category: z.enum(PAYMENT_CATEGORIES, { message: "Elegí la categoría" }),
  method: z.enum(PAYMENT_METHODS, { message: "Elegí el medio de pago" }),
  description: optionalText(300),
  date: z.string().min(1, "Elegí una fecha"),
  ownerId: optionalId,
  petId: optionalId,
});

export const eventTypeCategory = z.enum(EVENT_CATEGORIES);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Ingresá un email válido"),
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export type FieldErrors = Record<string, string[] | undefined>;
export type ActionResult<T = unknown> =
  | ({ ok: true } & T)
  | { ok: false; error: string; fieldErrors?: FieldErrors; code?: string };

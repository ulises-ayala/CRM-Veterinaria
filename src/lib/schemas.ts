import { z } from "zod";
import { EVENT_CATEGORIES, SEXES, SPECIES } from "./constants";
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
  notes: optionalText(1000),
});

export const petSchema = z.object({
  name: z.string().trim().min(1, "Ingresá el nombre").max(60),
  species: z.enum(SPECIES, { message: "Elegí la especie" }),
  breed: optionalText(60),
  sex: z.enum(SEXES, { message: "Elegí el sexo" }),
  birthDate: optionalDateInput,
  neutered: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  deceased: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  color: optionalText(40),
  microchip: optionalText(30),
  photoUrl: optionalText(300).refine((v) => v === null || /^(https?:\/\/|\/)/.test(v), "Usá un enlace que empiece con https://"),
  notes: optionalText(1000),
});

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

export const eventTypeCategory = z.enum(EVENT_CATEGORIES);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Ingresá un email válido"),
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export type FieldErrors = Record<string, string[] | undefined>;
export type ActionResult<T = unknown> =
  | ({ ok: true } & T)
  | { ok: false; error: string; fieldErrors?: FieldErrors; code?: string };

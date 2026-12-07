import { z } from "zod";
import { SEXES, SPECIES } from "./constants";
import { parseDateInput } from "./dates";

/** Esquemas del alta guiada. Los usa el cliente (validación por paso) y el servidor (validación total). */

const trimmed = (label: string, max = 60) =>
  z.string().trim().min(1, `Ingresá ${label}`).max(max, `Máximo ${max} caracteres`);

const optional = (max = 60) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : null));

const calendarDate = (message = "Fecha inválida") =>
  z.string().transform((v, ctx) => {
    const d = parseDateInput(v);
    if (!d) {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    return d;
  });

export const newOwnerSchema = z.object({
  firstName: trimmed("el nombre"),
  lastName: trimmed("el apellido"),
  phone: z
    .string()
    .trim()
    .min(1, "Ingresá un teléfono para avisarle")
    .max(30)
    .refine((v) => v.replace(/\D/g, "").length >= 8, "El teléfono parece incompleto"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, "Ingresá un email válido"),
  dni: optional(20),
  address: optional(150),
  locality: optional(60),
  notes: optional(1000),
});

export const ownerChoiceSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("existing"), ownerId: z.string().min(1, "Elegí el dueño o la dueña") }),
  newOwnerSchema.extend({ mode: z.literal("new") }),
]);

export const petDraftSchema = z.object({
  name: trimmed("el nombre de la mascota"),
  species: z.enum(SPECIES, { message: "Elegí la especie" }),
  sex: z.enum(SEXES, { message: "Elegí el sexo" }),
  birthDate: z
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
    }),
  breed: optional(60),
  weightKg: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v || !v.trim()) return null;
      const n = Number(v.replace(",", "."));
      if (!Number.isFinite(n) || n <= 0 || n > 250) {
        ctx.addIssue({ code: "custom", message: "Peso inválido" });
        return z.NEVER;
      }
      return n;
    }),
  neutered: z.boolean(),
  adopted: z.boolean().default(false),
  adoptedAt: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = parseDateInput(v);
      if (!d) {
        ctx.addIssue({ code: "custom", message: "Fecha de adopción inválida" });
        return z.NEVER;
      }
      return d;
    }),
  photoUrl: optional(300).refine((v) => v === null || /^(https?:\/\/|\/)/.test(v), "Usá un enlace que empiece con https://"),
});

export const healthItemSchema = z.object({
  eventTypeId: z.string().min(1),
  date: calendarDate("Fecha de aplicación inválida"),
});

export const registerPetSchema = z.object({
  owner: ownerChoiceSchema,
  pet: petDraftSchema,
  health: z.array(healthItemSchema).max(30).default([]),
});

export type RegisterPetPayload = z.input<typeof registerPetSchema>;
export type RegisterPetInput = z.output<typeof registerPetSchema>;

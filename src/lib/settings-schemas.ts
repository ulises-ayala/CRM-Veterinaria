import { z } from "zod";
import { EVENT_CATEGORIES, ROLES, SPECIES } from "./constants";

const emptyToNull = (v: string | undefined) => (v && v.trim() ? v.trim() : null);

export const clinicSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre de la veterinaria").max(80),
  phone: z.string().trim().max(30).optional().transform(emptyToNull),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .transform(emptyToNull)
    .refine((v) => v === null || z.string().email().safeParse(v).success, "Ingresá un email válido"),
  address: z.string().trim().max(150).optional().transform(emptyToNull),
  reminderLeadDays: z.coerce.number({ message: "Ingresá un número" }).int("Tiene que ser un número entero").min(1, "Mínimo 1 día").max(60, "Máximo 60 días"),
  primaryColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Elegí un color válido (ej. #4aa3e8)").transform((v) => v.toLowerCase()),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform(emptyToNull)
    .refine((v) => {
      if (v === null) return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    }, "Pegá un enlace que empiece con https://"),
});
export type ClinicInput = z.infer<typeof clinicSchema>;

export const eventTypeSchema = z
  .object({
    name: z.string().trim().min(2, "Poné un nombre").max(80),
    category: z.enum(EVENT_CATEGORIES, { message: "Elegí la categoría" }),
    allSpecies: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
    species: z.array(z.enum(SPECIES)).default([]),
    repeats: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
    repeatEveryDays: z.coerce.number().int("Tiene que ser un número entero").min(1, "Mínimo 1 día").max(3650, "Máximo 3650 días").optional(),
    active: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  })
  .superRefine((v, ctx) => {
    if (v.repeats && !v.repeatEveryDays) ctx.addIssue({ code: "custom", path: ["repeatEveryDays"], message: "Indicá cada cuántos días se repite" });
    if (!v.allSpecies && v.species.length === 0) ctx.addIssue({ code: "custom", path: ["species"], message: "Elegí al menos una especie" });
  });
export type EventTypeInput = z.infer<typeof eventTypeSchema>;

export const staffCreateSchema = z.object({
  name: z.string().trim().min(2, "Poné el nombre").max(80),
  email: z.string().trim().toLowerCase().email("Ingresá un email válido"),
  role: z.enum(ROLES, { message: "Elegí el rol" }),
  password: z.string().min(8, "Mínimo 8 caracteres").max(100),
});
export type StaffCreateInput = z.infer<typeof staffCreateSchema>;

export const roleSchema = z.enum(ROLES, { message: "Rol inválido" });
export const passwordSchema = z.string().min(8, "Mínimo 8 caracteres").max(100);

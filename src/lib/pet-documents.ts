import { z } from "zod";
import { dateInput } from "./schemas";

/** Documentos que la clínica emite y quedan guardados en la ficha (los certificados se calculan al vuelo, no se guardan). */
export const PET_DOCUMENT_KINDS = ["PRESCRIPTION", "CONSENT"] as const;
export type PetDocumentKind = (typeof PET_DOCUMENT_KINDS)[number];
export const PET_DOCUMENT_LABEL: Record<PetDocumentKind, string> = { PRESCRIPTION: "Receta", CONSENT: "Consentimiento" };
export const PRESCRIPTION_ITEMS_MAX = 12;

const RESPONSIBLE = "Declaro ser la persona responsable del paciente identificado en este documento y estar en condiciones de decidir sobre su atención.";
const INFORMED = "El profesional me explicó con palabras claras en qué consiste, para qué se hace, qué alternativas hay y qué cuidados se necesitan después. Pude hacer preguntas y me las respondieron.";

/** Textos modelo: se cargan en el formulario y se pueden editar antes de guardar. */
export const CONSENT_TEMPLATES = [
  {
    id: "surgery",
    label: "Cirugía y anestesia",
    title: "Cirugía con anestesia general",
    body: `${RESPONSIBLE}\n\n${INFORMED}\n\nEntiendo que toda cirugía y toda anestesia tienen riesgos, entre ellos reacciones a los medicamentos, sangrado, infección y, en casos poco frecuentes, la muerte del paciente, aun cuando se tomen todos los cuidados.\n\nInformé las enfermedades, alergias y medicación que conozco, y si se respetó el ayuno indicado.\n\nAutorizo a realizar el procedimiento indicado y las medidas de urgencia que hagan falta si durante su realización aparece una complicación.`,
  },
  {
    id: "sedation",
    label: "Sedación para estudios",
    title: "Sedación para estudio o procedimiento",
    body: `${RESPONSIBLE}\n\n${INFORMED}\n\nEntiendo que la sedación tiene riesgos, entre ellos reacciones a los medicamentos y complicaciones respiratorias o cardíacas, aun cuando se tomen todos los cuidados.\n\nInformé las enfermedades, alergias y medicación que conozco.\n\nAutorizo la sedación y la realización del estudio o procedimiento indicado.`,
  },
  {
    id: "hospitalization",
    label: "Internación",
    title: "Internación",
    body: `${RESPONSIBLE}\n\n${INFORMED}\n\nEntiendo que el estado del paciente puede cambiar durante la internación y que no es posible asegurar un resultado.\n\nAutorizo la internación, los estudios y los tratamientos necesarios. Me comprometo a dejar un teléfono en el que me puedan ubicar y a retirar al paciente cuando se le dé el alta.`,
  },
  {
    id: "euthanasia",
    label: "Eutanasia",
    title: "Eutanasia",
    body: `${RESPONSIBLE}\n\nEl profesional me explicó el estado del paciente, su pronóstico y las alternativas disponibles. Pude hacer preguntas y me las respondieron.\n\nEntiendo que el procedimiento es irreversible.\n\nSolicito y autorizo que se realice la eutanasia del paciente.`,
  },
  { id: "other", label: "Otro procedimiento", title: "", body: `${RESPONSIBLE}\n\n${INFORMED}\n\nAutorizo a realizar el procedimiento indicado.` },
] as const;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => v || null);

const base = { petId: z.string().min(1), date: dateInput, staffUserId: z.string().min(1, "Elegí el profesional") };

export const prescriptionSchema = z.object({
  ...base,
  diagnosis: text(300),
  notes: text(1000),
  items: z
    .array(
      z.object({
        drug: z.string().trim().min(1, "Poné el medicamento").max(160, "Máximo 160 caracteres"),
        quantity: text(80),
        directions: z.string().trim().min(1, "Poné cómo se administra").max(400, "Máximo 400 caracteres"),
      }),
    )
    .min(1, "Agregá al menos un medicamento")
    .max(PRESCRIPTION_ITEMS_MAX, `Hasta ${PRESCRIPTION_ITEMS_MAX} medicamentos por receta`),
});
export type PrescriptionInput = z.infer<typeof prescriptionSchema>;

export const consentSchema = z.object({
  ...base,
  ownerId: z.string().transform((v) => v || null),
  title: z.string().trim().min(3, "Poné el procedimiento").max(160, "Máximo 160 caracteres"),
  body: z.string().trim().min(20, "Escribí el texto del consentimiento").max(6000, "Máximo 6000 caracteres"),
});
export type ConsentInput = z.infer<typeof consentSchema>;

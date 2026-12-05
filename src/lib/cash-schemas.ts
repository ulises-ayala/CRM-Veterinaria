import { z } from "zod";
import { MANUAL_EXPENSE_CATEGORIES, PAYMENT_METHODS } from "./constants";
import { parseAmountToCents } from "./money";

const cents = (required: string) =>
  z
    .string()
    .min(1, required)
    .transform((v, ctx) => {
      const c = parseAmountToCents(v);
      if (c === null || c <= 0) {
        ctx.addIssue({ code: "custom", message: "Ingresá un monto válido, por ejemplo 25.000" });
        return z.NEVER;
      }
      return c;
    });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : null));

/** Egreso. `amount` es lo que escribe la persona ("25.000,50"); sale en centavos. */
export const expenseSchema = z.object({
  amount: cents("Ingresá el monto"),
  category: z.enum(MANUAL_EXPENSE_CATEGORIES as [string, ...string[]], { message: "Elegí el concepto" }),
  method: z.enum(PAYMENT_METHODS, { message: "Elegí el medio de pago" }),
  description: optionalText(300),
  date: z.string().min(1, "Elegí una fecha"),
  supplierId: z
    .string()
    .optional()
    .transform((v) => (v ? v : null)),
});

/** Pagos con uno o más medios (pago a cuenta de un cliente o a un proveedor). */
export const paymentLinesSchema = z
  .array(
    z.object({
      method: z.enum(PAYMENT_METHODS, { message: "Elegí el medio de pago" }),
      amountCents: z.number().int("El monto no es válido").positive("Ingresá un monto mayor a cero"),
    }),
  )
  .min(1, "Ingresá cuánto se paga")
  .max(6);

export const supplierPaymentSchema = z.object({
  supplierId: z.string().min(1),
  purchaseId: z.string().optional().nullable(),
  payments: paymentLinesSchema,
  note: optionalText(200),
});

export const closureSchema = z.object({
  counted: z
    .string()
    .min(1, "Ingresá el efectivo que contaste")
    .transform((v, ctx) => {
      const c = parseAmountToCents(v);
      if (c === null) {
        ctx.addIssue({ code: "custom", message: "Ingresá un monto válido, por ejemplo 25.000" });
        return z.NEVER;
      }
      return c;
    }),
  opening: z.string().optional(),
  note: optionalText(300),
});

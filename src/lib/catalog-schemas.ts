import { z } from "zod";
import {
  DESCRIPTION_MODES,
  PAYMENT_CATEGORIES,
  PAYMENT_METHODS,
  PRICE_MODES,
  PRODUCT_KINDS,
  SALE_SOURCES,
  UNIT_LABELS,
  UNIT_MODES,
} from "./constants";
import { parseAmountToCents } from "./money";
import { parseQty } from "./sales-math";
import { dateInput } from "./schemas";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .optional()
    .transform((v) => (v ? v : null));

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

/** "12.500" → centavos; vacío → 0 (o null si `nullable`). */
const money = (label: string, opts: { nullable?: boolean } = {}) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v || !v.trim()) return opts.nullable ? null : 0;
      const cents = parseAmountToCents(v);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: `${label}: ingresá un monto válido, por ejemplo 12.500` });
        return z.NEVER;
      }
      return cents;
    });

/** "1,5" → milésimas; vacío → 0 (o null). Acepta 0. */
const qty = (label: string, opts: { nullable?: boolean } = {}) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      const s = (v ?? "").trim();
      if (!s) return opts.nullable ? null : 0;
      if (/^0+([.,]0+)?$/.test(s)) return 0;
      const q = parseQty(s);
      if (q === null) {
        ctx.addIssue({ code: "custom", message: `${label}: ingresá una cantidad válida (hasta 3 decimales)` });
        return z.NEVER;
      }
      return q;
    });

const percent = z
  .string()
  .optional()
  .transform((v, ctx) => {
    const s = (v ?? "").trim().replace(",", ".");
    if (!s) return 0;
    const n = Number(s);
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      ctx.addIssue({ code: "custom", message: "El descuento va de 0 a 100 (entero)" });
      return z.NEVER;
    }
    return n;
  });

export const productSchema = z.object({
  kind: z.enum(PRODUCT_KINDS, { message: "Elegí producto o servicio" }),
  code: text(40),
  barcode: text(40),
  name: z.string().trim().min(1, "Ingresá el nombre").max(120),
  description: text(500),
  categoryId: text(60),
  supplierId: text(60),
  price: money("Precio"),
  cost: money("Costo"),
  promoPct: percent,
  priceMode: z.enum(PRICE_MODES).default("FIXED"),
  descriptionMode: z.enum(DESCRIPTION_MODES).default("FIXED"),
  unitMode: z.enum(UNIT_MODES).default("UNIT"),
  unitLabel: z.enum(UNIT_LABELS).default("u"),
  trackStock: bool,
  minStock: qty("Stock mínimo"),
  maxStock: qty("Stock máximo", { nullable: true }),
  initialStock: qty("Stock inicial"),
  paymentCategory: z.enum(PAYMENT_CATEGORIES, { message: "Elegí la categoría de cobro" }),
  active: bool,
});
export type ProductFormValues = z.infer<typeof productSchema>;

export const supplierSchema = z.object({
  name: z.string().trim().min(1, "Ingresá el nombre").max(100),
  taxId: text(20),
  contact: text(80),
  phone: text(40),
  email: text(120),
  address: text(150),
  notes: text(500),
  active: bool,
});

export const adjustStockSchema = z.object({
  productId: z.string().min(1, "Elegí el producto"),
  type: z.enum(["ADJUSTMENT", "LOSS", "RETURN"], { message: "Elegí el tipo de movimiento" }),
  /** Con signo solo en ADJUSTMENT ("+3" / "-2"); en los otros se toma el valor absoluto. */
  direction: z.enum(["IN", "OUT"]).default("IN"),
  qty: z.string().min(1, "Ingresá la cantidad").transform((v, ctx) => {
    const q = parseQty(v);
    if (q === null) {
      ctx.addIssue({ code: "custom", message: "Ingresá una cantidad válida (hasta 3 decimales)" });
      return z.NEVER;
    }
    return q;
  }),
  note: text(200),
});

// ───────────────────────── Ventas ─────────────────────────

const id = z.string().min(1).max(60);
const cents = z.number().int().min(0).max(100_000_000_000);

export const saleLineSchema = z.object({
  productId: id,
  qtyMilli: z.number().int().min(1).max(100_000_000),
  unitPriceCents: cents.nullable().optional(),
  discountPct: z.number().int().min(0).max(100).optional(),
  description: z.string().trim().max(200).nullable().optional(),
});

export const saleCartSchema = z.object({
  saleId: id.nullable().optional(),
  source: z.enum(SALE_SOURCES).optional(),
  ownerId: id.nullable().optional(),
  petId: id.nullable().optional(),
  sellerId: id.nullable().optional(),
  eventId: id.nullable().optional(),
  lines: z.array(saleLineSchema).min(1, "Agregá al menos un producto o servicio").max(200),
  discount: z
    .union([
      z.object({ mode: z.literal("PCT"), value: z.number().min(0).max(100) }),
      z.object({ mode: z.literal("AMOUNT"), value: cents }),
    ])
    .nullable()
    .optional(),
  payments: z
    .array(z.object({ method: z.enum(PAYMENT_METHODS), amountCents: z.number().int().min(1).max(100_000_000_000) }))
    .max(8)
    .default([]),
  note: z.string().trim().max(300).nullable().optional(),
});
export type SaleCart = z.infer<typeof saleCartSchema>;

export const orderLinesSchema = z.object({
  eventId: id,
  lines: z.array(saleLineSchema).max(200),
});

export const purchaseSchema = z.object({
  supplierId: id,
  invoiceNumber: z.string().trim().max(40).nullable().optional(),
  invoiceDate: z.string().min(1, "Elegí la fecha de la factura"),
  totalCents: cents.nullable().optional(),
  applyBonus: z.boolean().optional(),
  paidCents: cents.default(0),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable().optional(),
  note: z.string().trim().max(300).nullable().optional(),
  items: z
    .array(
      z.object({
        productId: id,
        qtyMilli: z.number().int().min(1).max(100_000_000),
        unitCostCents: cents,
        newPriceCents: cents.nullable().optional(),
      }),
    )
    .min(1, "Agregá al menos un producto a la compra")
    .max(300),
});

export const voidSchema = z.object({ reason: z.string().trim().max(300).optional() });

export const parseInvoiceDate = dateInput;

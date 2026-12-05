import type { Product } from "@prisma/client";
import type { ProductRow } from "./product-dialog";

type WithRels = Product & { category?: { id: string; name: string } | null; supplier?: { id: string; name: string } | null };

/** Producto de Prisma → fila serializable para los componentes cliente de inventario. */
export function toProductRow(p: WithRels): ProductRow {
  return {
    id: p.id,
    kind: p.kind,
    code: p.code,
    barcode: p.barcode,
    name: p.name,
    description: p.description,
    categoryId: p.categoryId,
    categoryName: p.category?.name ?? null,
    supplierId: p.supplierId,
    supplierName: p.supplier?.name ?? null,
    priceCents: p.priceCents,
    costCents: p.costCents,
    promoDiscountPct: p.promoDiscountPct,
    priceMode: p.priceMode,
    descriptionMode: p.descriptionMode,
    unitMode: p.unitMode,
    unitLabel: p.unitLabel,
    trackStock: p.trackStock,
    stockMilli: p.stockMilli,
    minStockMilli: p.minStockMilli,
    maxStockMilli: p.maxStockMilli,
    paymentCategory: p.paymentCategory,
    active: p.active,
  };
}

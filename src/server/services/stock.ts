import type { Prisma, PrismaClient } from "@prisma/client";
import { STOCK_MOVEMENT_TYPES, type StockMovementType } from "@/lib/constants";
import { isLowStock, stockValue } from "@/lib/sales-math";
import { DomainError } from "./events";

type Tx = Prisma.TransactionClient;

export interface MoveStockInput {
  clinicId: string;
  productId: string;
  type: StockMovementType;
  /** Con signo: + entra, − sale. */
  qtyMilli: number;
  unitCostCents?: number | null;
  saleId?: string | null;
  purchaseId?: string | null;
  note?: string | null;
  createdById?: string | null;
  at?: Date;
}

/**
 * Único punto por el que cambia el stock: incrementa de forma atómica y deja el movimiento (kardex)
 * con el saldo resultante. Solo se llama dentro de una transacción.
 */
export async function moveStock(tx: Tx, input: MoveStockInput) {
  const updated = await tx.product.update({
    where: { id: input.productId },
    data: { stockMilli: { increment: input.qtyMilli } },
    select: { stockMilli: true },
  });
  return tx.stockMovement.create({
    data: {
      clinicId: input.clinicId,
      productId: input.productId,
      type: input.type,
      qtyMilli: input.qtyMilli,
      stockAfterMilli: updated.stockMilli,
      unitCostCents: input.unitCostCents ?? null,
      saleId: input.saleId ?? null,
      purchaseId: input.purchaseId ?? null,
      note: input.note?.trim() || null,
      createdById: input.createdById ?? null,
      // Siempre con la hora del server (no el default de la base): así todos los movimientos comparten reloj y el
      // orden del kardex no depende de la diferencia entre ambos relojes.
      createdAt: input.at ?? new Date(),
    },
  });
}

export const MANUAL_MOVEMENT_TYPES = ["ADJUSTMENT", "LOSS", "RETURN"] as const;
export type ManualMovementType = (typeof MANUAL_MOVEMENT_TYPES)[number];

export interface AdjustStockInput {
  clinicId: string;
  productId: string;
  /** ADJUSTMENT puede sumar o restar; LOSS siempre resta; RETURN siempre suma. */
  type: ManualMovementType;
  qtyMilli: number;
  note?: string | null;
  createdById?: string | null;
  at?: Date;
}

/** Ajuste manual de stock (conteo, pérdida/vencimiento, devolución de un cliente). */
export async function adjustStock(db: PrismaClient, input: AdjustStockInput) {
  if (!(MANUAL_MOVEMENT_TYPES as readonly string[]).includes(input.type)) throw new DomainError("Elegí un tipo de movimiento válido.");
  if (!Number.isSafeInteger(input.qtyMilli) || input.qtyMilli === 0) throw new DomainError("La cantidad tiene que ser distinta de cero.");
  if (Math.abs(input.qtyMilli) > 100_000_000) throw new DomainError("La cantidad es demasiado grande.");
  const qty = input.type === "LOSS" ? -Math.abs(input.qtyMilli) : input.type === "RETURN" ? Math.abs(input.qtyMilli) : input.qtyMilli;
  return db.$transaction(async (tx) => {
    const p = await tx.product.findFirst({ where: { id: input.productId, clinicId: input.clinicId } });
    if (!p) throw new DomainError("El producto no existe.");
    if (p.kind !== "PRODUCT" || !p.trackStock) throw new DomainError("Este ítem no lleva control de stock.");
    return moveStock(tx, { ...input, qtyMilli: qty, unitCostCents: p.costCents });
  });
}

export interface MovementFilters {
  productId?: string;
  type?: string;
  limit?: number;
}

/** Kardex: movimientos más recientes primero. */
export async function listMovements(db: PrismaClient, clinicId: string, f: MovementFilters = {}) {
  const where: Prisma.StockMovementWhereInput = { clinicId };
  if (f.productId) where.productId = f.productId;
  if (f.type && (STOCK_MOVEMENT_TYPES as readonly string[]).includes(f.type)) where.type = f.type;
  const take = Math.min(Math.max(f.limit ?? 200, 1), 1000);
  return db.stockMovement.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    include: {
      product: { select: { id: true, name: true, code: true, unitLabel: true } },
      createdBy: { select: { name: true } },
      sale: { select: { id: true, number: true } },
      purchase: { select: { id: true, number: true } },
    },
  });
}

export interface StockSummary {
  trackedCount: number;
  lowCount: number;
  outCount: number;
  /** Stock valorizado al costo / al precio de venta (solo lo que hay: el stock negativo no resta). */
  valueAtCostCents: number;
  valueAtPriceCents: number;
}

/** Productos con control de stock activos y su resumen valorizado. */
export async function stockOverview(db: PrismaClient, clinicId: string) {
  const products = await db.product.findMany({
    where: { clinicId, kind: "PRODUCT", trackStock: true, active: true },
    orderBy: { name: "asc" },
    include: { category: { select: { name: true } }, supplier: { select: { name: true } } },
  });
  const summary: StockSummary = { trackedCount: products.length, lowCount: 0, outCount: 0, valueAtCostCents: 0, valueAtPriceCents: 0 };
  for (const p of products) {
    if (isLowStock(p.stockMilli, p.minStockMilli)) summary.lowCount++;
    if (p.stockMilli <= 0) summary.outCount++;
    summary.valueAtCostCents += stockValue(p.stockMilli, p.costCents);
    summary.valueAtPriceCents += stockValue(p.stockMilli, p.priceMode === "OPEN" ? 0 : p.priceCents);
  }
  return { products, summary };
}

/** Productos por debajo (o en) el mínimo. Prisma no compara columnas entre sí: se filtra en memoria (el catálogo es chico). */
export async function lowStockProducts(db: PrismaClient, clinicId: string) {
  const products = await db.product.findMany({
    where: { clinicId, kind: "PRODUCT", trackStock: true, active: true, minStockMilli: { gt: 0 } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true, unitLabel: true, stockMilli: true, minStockMilli: true, maxStockMilli: true, supplier: { select: { id: true, name: true } } },
  });
  return products.filter((p) => isLowStock(p.stockMilli, p.minStockMilli));
}

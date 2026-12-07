import type { Prisma, PrismaClient, Product } from "@prisma/client";
import {
  DEFAULT_PAYMENT_CATEGORY,
  DESCRIPTION_MODES,
  MAX_PRICE_CENTS,
  MAX_QTY_MILLI,
  PAYMENT_CATEGORIES,
  PRICE_MODES,
  PRODUCT_KINDS,
  UNIT_LABELS,
  UNIT_MODES,
  type ProductKind,
} from "@/lib/constants";
import { isLowStock, promoPrice } from "@/lib/sales-math";
import { DomainError } from "./events";
import { moveStock } from "./stock";

export interface ProductInput {
  clinicId: string;
  kind: string;
  code?: string | null;
  barcode?: string | null;
  name: string;
  description?: string | null;
  categoryId?: string | null;
  supplierId?: string | null;
  priceCents: number;
  costCents?: number;
  promoDiscountPct?: number;
  priceMode?: string;
  descriptionMode?: string;
  unitMode?: string;
  unitLabel?: string;
  trackStock?: boolean;
  minStockMilli?: number;
  maxStockMilli?: number | null;
  paymentCategory?: string | null;
  active?: boolean;
  /** Solo al crear: genera un movimiento INITIAL. */
  initialStockMilli?: number;
  createdById?: string | null;
}

const inSet = (set: readonly string[], v: string | undefined) => (v === undefined ? true : set.includes(v));

/** Siguiente código libre: P-0001 (productos) / S-0001 (servicios). */
export async function nextProductCode(db: PrismaClient | Prisma.TransactionClient, clinicId: string, kind: ProductKind): Promise<string> {
  const prefix = kind === "SERVICE" ? "S" : "P";
  const existing = await db.product.findMany({ where: { clinicId, code: { startsWith: `${prefix}-` } }, select: { code: true } });
  let max = 0;
  for (const { code } of existing) {
    const m = /^[PS]-(\d+)$/.exec(code);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(4, "0")}`;
}

async function validate(db: PrismaClient | Prisma.TransactionClient, input: ProductInput, exceptId?: string) {
  const { clinicId } = input;
  const name = input.name.trim();
  if (!name) throw new DomainError("Ingresá el nombre.");
  if (name.length > 120) throw new DomainError("El nombre es muy largo (máximo 120 caracteres).");
  if (!(PRODUCT_KINDS as readonly string[]).includes(input.kind)) throw new DomainError("Elegí si es un producto o un servicio.");
  const kind = input.kind as ProductKind;
  if (!inSet(PRICE_MODES, input.priceMode)) throw new DomainError("Modo de precio inválido.");
  if (!inSet(DESCRIPTION_MODES, input.descriptionMode)) throw new DomainError("Modo de descripción inválido.");
  if (!inSet(UNIT_MODES, input.unitMode)) throw new DomainError("Modo de unidad inválido.");
  const paymentCategory = input.paymentCategory || DEFAULT_PAYMENT_CATEGORY[kind];
  if (!(PAYMENT_CATEGORIES as readonly string[]).includes(paymentCategory)) throw new DomainError("Elegí una categoría de cobro válida.");

  const money = (v: number | undefined, label: string) => {
    const n = v ?? 0;
    if (!Number.isSafeInteger(n) || n < 0 || n > MAX_PRICE_CENTS) throw new DomainError(`${label} inválido.`);
    return n;
  };
  const priceCents = money(input.priceCents, "El precio");
  const costCents = money(input.costCents, "El costo");
  const priceMode = input.priceMode ?? "FIXED";
  if (priceMode === "FIXED" && priceCents <= 0) throw new DomainError("Ingresá el precio de venta (o elegí precio abierto).");
  const promo = input.promoDiscountPct ?? 0;
  if (!Number.isInteger(promo) || promo < 0 || promo > 100) throw new DomainError("El descuento promocional va de 0 a 100%.");

  const isService = kind === "SERVICE";
  const unitMode = isService ? "UNIT" : (input.unitMode ?? "UNIT");
  const unitLabel = unitMode === "UNIT" ? "u" : (input.unitLabel ?? "kg");
  if (!(UNIT_LABELS as readonly string[]).includes(unitLabel)) throw new DomainError("Unidad inválida.");
  const trackStock = isService ? false : (input.trackStock ?? true);
  const minStockMilli = trackStock ? (input.minStockMilli ?? 0) : 0;
  const maxStockMilli = trackStock ? (input.maxStockMilli ?? null) : null;
  for (const v of [minStockMilli, maxStockMilli ?? 0]) if (!Number.isSafeInteger(v) || v < 0 || v > MAX_QTY_MILLI) throw new DomainError("El stock mínimo o máximo no es válido.");
  if (maxStockMilli !== null && maxStockMilli > 0 && maxStockMilli < minStockMilli) throw new DomainError("El stock máximo no puede ser menor al mínimo.");
  if (unitMode === "UNIT" && (minStockMilli % 1000 !== 0 || (maxStockMilli ?? 0) % 1000 !== 0)) throw new DomainError("Un producto por unidad lleva el stock en números enteros.");

  const code = input.code?.trim() || (await nextProductCode(db, clinicId, kind));
  if (code.length > 40) throw new DomainError("El código es muy largo (máximo 40 caracteres).");
  const dupCode = await db.product.findFirst({ where: { clinicId, code, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { id: true } });
  if (dupCode) throw new DomainError(`Ya existe un ítem con el código ${code}.`);
  const barcode = input.barcode?.trim() || null;
  if (barcode) {
    if (barcode.length > 40) throw new DomainError("El código de barras es muy largo.");
    const dupBar = await db.product.findFirst({ where: { clinicId, barcode, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { name: true } });
    if (dupBar) throw new DomainError(`El código de barras ya lo usa “${dupBar.name}”.`);
  }
  const categoryId = input.categoryId || null;
  if (categoryId && !(await db.productCategory.findFirst({ where: { id: categoryId, clinicId }, select: { id: true } }))) throw new DomainError("El rubro no existe.");
  const supplierId = input.supplierId || null;
  if (supplierId && !(await db.supplier.findFirst({ where: { id: supplierId, clinicId }, select: { id: true } }))) throw new DomainError("El proveedor no existe.");
  const description = input.description?.trim() || null;
  if (description && description.length > 500) throw new DomainError("La descripción es muy larga (máximo 500 caracteres).");

  return {
    kind,
    code,
    barcode,
    name,
    description,
    categoryId,
    supplierId,
    priceCents,
    costCents,
    promoDiscountPct: promo,
    priceMode,
    descriptionMode: isService ? (input.descriptionMode ?? "FIXED") : "FIXED",
    unitMode,
    unitLabel,
    trackStock,
    minStockMilli,
    maxStockMilli,
    paymentCategory,
    active: input.active ?? true,
  };
}

export async function createProduct(db: PrismaClient, input: ProductInput): Promise<Product> {
  return db.$transaction(async (tx) => {
    const data = await validate(tx, input);
    const initial = input.initialStockMilli ?? 0;
    if (initial !== 0 && (!data.trackStock || !Number.isSafeInteger(initial) || initial < 0 || initial > MAX_QTY_MILLI)) throw new DomainError("El stock inicial no es válido.");
    if (initial > 0 && data.unitMode === "UNIT" && initial % 1000 !== 0) throw new DomainError("Un producto por unidad lleva el stock en números enteros.");
    const product = await tx.product.create({ data: { clinicId: input.clinicId, ...data } });
    if (initial > 0) await moveStock(tx, { clinicId: input.clinicId, productId: product.id, type: "INITIAL", qtyMilli: initial, unitCostCents: data.costCents, note: "Stock inicial", createdById: input.createdById });
    return tx.product.findUniqueOrThrow({ where: { id: product.id } });
  });
}

/** El stock no se edita acá: se mueve con compras, ventas y ajustes (queda en el kardex). */
export async function updateProduct(db: PrismaClient, id: string, input: ProductInput): Promise<Product> {
  return db.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({ where: { id, clinicId: input.clinicId } });
    if (!existing) throw new DomainError("El ítem no existe.");
    const data = await validate(tx, input, id);
    if (data.kind !== existing.kind && (await tx.saleItem.count({ where: { productId: id } })) + (await tx.stockMovement.count({ where: { productId: id } })) > 0) {
      throw new DomainError("No se puede cambiar entre producto y servicio un ítem que ya tiene movimientos.");
    }
    return tx.product.update({ where: { id }, data });
  });
}

/** Sin historia se borra; con ventas, compras o movimientos solo se desactiva (el historial conserva el nombre). */
export async function deleteProduct(db: PrismaClient, clinicId: string, id: string): Promise<{ deleted: boolean }> {
  const p = await db.product.findFirst({ where: { id, clinicId } });
  if (!p) throw new DomainError("El ítem no existe.");
  const [sales, purchases, moves] = await Promise.all([
    db.saleItem.count({ where: { productId: id } }),
    db.purchaseItem.count({ where: { productId: id } }),
    db.stockMovement.count({ where: { productId: id, NOT: { type: "INITIAL" } } }),
  ]);
  if (sales + purchases + moves > 0) {
    await db.product.update({ where: { id }, data: { active: false } });
    return { deleted: false };
  }
  await db.product.delete({ where: { id } });
  return { deleted: true };
}

/**
 * Sube o baja el precio de venta un % a los ítems elegidos (típico con la inflación). Redondea a pesos enteros
 * y salta los de precio abierto. Devuelve cuántos cambiaron.
 */
export async function bulkAdjustPrices(db: PrismaClient, clinicId: string, ids: string[], pct: number): Promise<{ updated: number }> {
  if (!Number.isFinite(pct) || pct < -90 || pct > 500 || pct === 0) throw new DomainError("Ingresá un porcentaje distinto de cero (entre -90% y 500%).");
  if (ids.length === 0) throw new DomainError("Elegí al menos un ítem.");
  const products = await db.product.findMany({ where: { clinicId, id: { in: ids.slice(0, 1000) }, priceMode: "FIXED" } });
  let updated = 0;
  await db.$transaction(async (tx) => {
    for (const p of products) {
      const next = Math.min(Math.max(Math.round((p.priceCents * (1 + pct / 100)) / 100) * 100, 100), MAX_PRICE_CENTS);
      if (next === p.priceCents) continue;
      await tx.product.update({ where: { id: p.id }, data: { priceCents: next } });
      updated++;
    }
  });
  return { updated };
}

// ───────────────────────── Listados ─────────────────────────

export interface ProductFilters {
  q?: string;
  kind?: string;
  categoryId?: string;
  supplierId?: string;
  /** "all" | "active" (default) | "inactive" */
  status?: string;
  lowStock?: boolean;
  limit?: number;
}

export async function listProducts(db: PrismaClient, clinicId: string, f: ProductFilters = {}) {
  const where: Prisma.ProductWhereInput = { clinicId };
  if (f.kind && (PRODUCT_KINDS as readonly string[]).includes(f.kind)) where.kind = f.kind;
  if (f.categoryId) where.categoryId = f.categoryId === "none" ? null : f.categoryId;
  if (f.supplierId) where.supplierId = f.supplierId;
  if (f.status === "inactive") where.active = false;
  else if (f.status !== "all") where.active = true;
  const terms = (f.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 4);
  if (terms.length) {
    where.AND = terms.map((t) => ({ OR: [{ name: { contains: t, mode: "insensitive" as const } }, { code: { contains: t, mode: "insensitive" as const } }, { barcode: { contains: t, mode: "insensitive" as const } }, { description: { contains: t, mode: "insensitive" as const } }] }));
  }
  const rows = await db.product.findMany({
    where,
    orderBy: [{ name: "asc" }],
    take: Math.min(Math.max(f.limit ?? 600, 1), 2000),
    include: { category: { select: { id: true, name: true } }, supplier: { select: { id: true, name: true } } },
  });
  return f.lowStock ? rows.filter((p) => p.kind === "PRODUCT" && isLowStock(p.stockMilli, p.minStockMilli, p.trackStock)) : rows;
}

export async function getProduct(db: PrismaClient, clinicId: string, id: string) {
  return db.product.findFirst({
    where: { id, clinicId },
    include: { category: { select: { id: true, name: true } }, supplier: { select: { id: true, name: true } } },
  });
}

/** Producto para el POS (serializable). El precio ya trae la promo aplicada. */
export interface PosProduct {
  id: string;
  kind: string;
  code: string;
  barcode: string | null;
  name: string;
  categoryName: string | null;
  unitMode: string;
  unitLabel: string;
  priceMode: string;
  descriptionMode: string;
  listPriceCents: number;
  priceCents: number;
  promoDiscountPct: number;
  trackStock: boolean;
  stockMilli: number;
  minStockMilli: number;
  paymentCategory: string;
}

export function toPosProduct(p: Product & { category?: { name: string } | null }): PosProduct {
  return {
    id: p.id,
    kind: p.kind,
    code: p.code,
    barcode: p.barcode,
    name: p.name,
    categoryName: p.category?.name ?? null,
    unitMode: p.unitMode,
    unitLabel: p.unitLabel,
    priceMode: p.priceMode,
    descriptionMode: p.descriptionMode,
    listPriceCents: p.priceCents,
    priceCents: promoPrice(p.priceCents, p.promoDiscountPct),
    promoDiscountPct: p.promoDiscountPct,
    trackStock: p.kind === "PRODUCT" && p.trackStock,
    stockMilli: p.stockMilli,
    minStockMilli: p.minStockMilli,
    paymentCategory: p.paymentCategory,
  };
}

export async function posCatalog(db: PrismaClient, clinicId: string): Promise<PosProduct[]> {
  const rows = await db.product.findMany({ where: { clinicId, active: true }, orderBy: { name: "asc" }, include: { category: { select: { name: true } } }, take: 3000 });
  return rows.map(toPosProduct);
}

/** Búsqueda para el ⌘K: nombre, código o código de barras. */
export async function searchProducts(db: PrismaClient, clinicId: string, q: string, limit = 6) {
  const terms = q.trim().split(/\s+/).filter(Boolean).slice(0, 4);
  if (terms.length === 0) return [];
  return db.product.findMany({
    where: { clinicId, active: true, AND: terms.map((t) => ({ OR: [{ name: { contains: t, mode: "insensitive" as const } }, { code: { contains: t, mode: "insensitive" as const } }, { barcode: { contains: t, mode: "insensitive" as const } }] })) },
    orderBy: { name: "asc" },
    take: limit,
    select: { id: true, name: true, code: true, kind: true, priceCents: true, promoDiscountPct: true, priceMode: true, stockMilli: true, trackStock: true, unitLabel: true },
  });
}

// ───────────────────────── Rubros ─────────────────────────

export async function listCategories(db: PrismaClient, clinicId: string) {
  return db.productCategory.findMany({ where: { clinicId }, orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
}

export async function createCategory(db: PrismaClient, clinicId: string, name: string) {
  const n = name.trim();
  if (!n) throw new DomainError("Ingresá el nombre del rubro.");
  if (n.length > 60) throw new DomainError("El nombre del rubro es muy largo.");
  if (await db.productCategory.findFirst({ where: { clinicId, name: n } })) throw new DomainError("Ya existe un rubro con ese nombre.");
  return db.productCategory.create({ data: { clinicId, name: n } });
}

export async function renameCategory(db: PrismaClient, clinicId: string, id: string, name: string) {
  const n = name.trim();
  if (!n) throw new DomainError("Ingresá el nombre del rubro.");
  const cat = await db.productCategory.findFirst({ where: { id, clinicId } });
  if (!cat) throw new DomainError("El rubro no existe.");
  if (await db.productCategory.findFirst({ where: { clinicId, name: n, NOT: { id } } })) throw new DomainError("Ya existe un rubro con ese nombre.");
  return db.productCategory.update({ where: { id }, data: { name: n } });
}

/** Borrar un rubro deja sus productos sin rubro (no los borra). */
export async function deleteCategory(db: PrismaClient, clinicId: string, id: string) {
  const cat = await db.productCategory.findFirst({ where: { id, clinicId } });
  if (!cat) throw new DomainError("El rubro no existe.");
  await db.productCategory.delete({ where: { id } });
}

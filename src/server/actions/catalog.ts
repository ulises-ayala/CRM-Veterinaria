"use server";

import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/staff";
import { adjustStockSchema, productSchema, supplierSchema } from "@/lib/catalog-schemas";
import { bulkAdjustPrices, createCategory, createProduct, deleteCategory, deleteProduct, renameCategory, updateProduct } from "@/server/services/catalog";
import { adjustStock } from "@/server/services/stock";
import { createSupplier, deleteSupplier, updateSupplier } from "@/server/services/suppliers";
import { z } from "zod";
import { formObject, run } from "./util";

/** Catálogo, rubros, proveedores y ajustes de stock: solo ADMIN (permiso "inventory"). El clinicId sale de la sesión. */

function productInput(fd: FormData) {
  const v = productSchema.parse(formObject(fd));
  return {
    kind: v.kind,
    code: v.code,
    barcode: v.barcode,
    name: v.name,
    description: v.description,
    categoryId: v.categoryId,
    supplierId: v.supplierId,
    priceCents: v.price ?? 0,
    costCents: v.cost ?? 0,
    promoDiscountPct: v.promoPct,
    priceMode: v.priceMode,
    descriptionMode: v.descriptionMode,
    unitMode: v.unitMode,
    unitLabel: v.unitLabel,
    trackStock: v.trackStock,
    minStockMilli: v.minStock ?? 0,
    maxStockMilli: v.maxStock,
    paymentCategory: v.paymentCategory,
    active: v.active,
    initialStockMilli: v.initialStock ?? 0,
  };
}

export async function createProductAction(fd: FormData) {
  return run(async () => {
    const { clinicId, user } = await requirePermission("inventory");
    const p = await createProduct(db, { clinicId, createdById: user.id, ...productInput(fd) });
    return { id: p.id, name: p.name, code: p.code };
  });
}

export async function updateProductAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    const { initialStockMilli: _ignored, ...input } = productInput(fd);
    void _ignored;
    const p = await updateProduct(db, id, { clinicId, ...input });
    return { id: p.id, name: p.name, code: p.code };
  });
}

export async function deleteProductAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    return deleteProduct(db, clinicId, id);
  });
}

export async function bulkPriceAction(ids: string[], pct: number) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    z.array(z.string().min(1)).max(1000).parse(ids);
    z.number().parse(pct);
    return bulkAdjustPrices(db, clinicId, ids, pct);
  });
}

export async function adjustStockAction(fd: FormData) {
  return run(async () => {
    const { clinicId, user } = await requirePermission("inventory");
    const v = adjustStockSchema.parse(formObject(fd));
    const signed = v.type === "ADJUSTMENT" && v.direction === "OUT" ? -v.qty : v.qty;
    const m = await adjustStock(db, { clinicId, productId: v.productId, type: v.type, qtyMilli: signed, note: v.note, createdById: user.id });
    return { stockAfterMilli: m.stockAfterMilli };
  });
}

export async function createCategoryAction(name: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    const c = await createCategory(db, clinicId, z.string().parse(name));
    return { id: c.id, name: c.name };
  });
}

export async function renameCategoryAction(id: string, name: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    await renameCategory(db, clinicId, id, z.string().parse(name));
    return {};
  });
}

export async function deleteCategoryAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    await deleteCategory(db, clinicId, id);
    return {};
  });
}

export async function saveSupplierAction(id: string | null, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    const v = supplierSchema.parse(formObject(fd));
    const s = id ? await updateSupplier(db, id, { clinicId, ...v }) : await createSupplier(db, { clinicId, ...v });
    return { id: s.id, name: s.name };
  });
}

export async function deleteSupplierAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("inventory");
    return deleteSupplier(db, clinicId, id);
  });
}

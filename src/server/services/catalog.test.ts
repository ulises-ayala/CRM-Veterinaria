import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { bulkAdjustPrices, createCategory, createProduct, deleteCategory, deleteProduct, listCategories, listProducts, nextProductCode, posCatalog, renameCategory, searchProducts, updateProduct } from "./catalog";
import { adjustStock, listMovements, lowStockProducts, stockOverview } from "./stock";
import { createSupplier, deleteSupplier, listSuppliers, updateSupplier } from "./suppliers";
import { DomainError } from "./events";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";
import { can, maxDiscountPct } from "../auth/permissions";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const base = { kind: "PRODUCT", priceCents: 10_000_00 } as const;

describe("productos y servicios", () => {
  it("genera el código solo y lo incrementa", async () => {
    const { clinic } = await seedClinic(db);
    const a = await createProduct(db, { clinicId: clinic.id, ...base, name: "Alimento A" });
    const b = await createProduct(db, { clinicId: clinic.id, ...base, name: "Alimento B" });
    const s = await createProduct(db, { clinicId: clinic.id, kind: "SERVICE", name: "Consulta", priceCents: 25_000_00 });
    expect([a.code, b.code, s.code]).toEqual(["P-0001", "P-0002", "S-0001"]);
    expect(await nextProductCode(db, clinic.id, "PRODUCT")).toBe("P-0003");
  });

  it("el código y el código de barras son únicos por clínica (pero se pueden repetir entre clínicas)", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await createProduct(db, { clinicId: a.clinic.id, ...base, name: "X", code: "ABC", barcode: "7790001" });
    await expect(createProduct(db, { clinicId: a.clinic.id, ...base, name: "Y", code: "ABC" })).rejects.toThrow(/código ABC/);
    await expect(createProduct(db, { clinicId: a.clinic.id, ...base, name: "Y", code: "DEF", barcode: "7790001" })).rejects.toThrow(/código de barras/);
    await expect(createProduct(db, { clinicId: b.clinic.id, ...base, name: "Y", code: "ABC", barcode: "7790001" })).resolves.toBeTruthy();
    // dos productos sin código de barras no chocan
    await createProduct(db, { clinicId: a.clinic.id, ...base, name: "Z1" });
    await createProduct(db, { clinicId: a.clinic.id, ...base, name: "Z2" });
  });

  it("valida precio, descuento, mínimos y servicios sin stock", async () => {
    const { clinic } = await seedClinic(db);
    await expect(createProduct(db, { clinicId: clinic.id, kind: "PRODUCT", name: "Sin precio", priceCents: 0 })).rejects.toThrow(/precio de venta/);
    await expect(createProduct(db, { clinicId: clinic.id, ...base, name: "Promo", promoDiscountPct: 120 })).rejects.toThrow(/0 a 100/);
    await expect(createProduct(db, { clinicId: clinic.id, ...base, name: "Min>Max", minStockMilli: 5000, maxStockMilli: 2000 })).rejects.toThrow(/máximo/);
    await expect(createProduct(db, { clinicId: clinic.id, ...base, name: "  " })).rejects.toBeInstanceOf(DomainError);
    await expect(createProduct(db, { clinicId: clinic.id, ...base, name: "Mala unidad", unitMode: "FRACTIONAL", unitLabel: "tonelada" })).rejects.toThrow(/Unidad/);
    const open = await createProduct(db, { clinicId: clinic.id, kind: "SERVICE", name: "Varios", priceCents: 0, priceMode: "OPEN", descriptionMode: "OPEN", trackStock: true, minStockMilli: 3000 });
    expect(open.trackStock).toBe(false);
    expect(open.minStockMilli).toBe(0);
    expect(open.descriptionMode).toBe("OPEN");
  });

  it("rubro y proveedor tienen que ser de la clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const cat = await createCategory(db, b.clinic.id, "Ajeno");
    const sup = await createSupplier(db, { clinicId: b.clinic.id, name: "Ajeno SA" });
    await expect(createProduct(db, { clinicId: a.clinic.id, ...base, name: "P", categoryId: cat.id })).rejects.toThrow(/rubro/);
    await expect(createProduct(db, { clinicId: a.clinic.id, ...base, name: "P", supplierId: sup.id })).rejects.toThrow(/proveedor/);
  });

  it("stock inicial deja un movimiento INITIAL; por unidad exige enteros", async () => {
    const { clinic } = await seedClinic(db);
    const p = await createProduct(db, { clinicId: clinic.id, ...base, name: "Con stock", initialStockMilli: 12_000 });
    expect(p.stockMilli).toBe(12_000);
    const moves = await listMovements(db, clinic.id, { productId: p.id });
    expect(moves.map((m) => [m.type, m.qtyMilli, m.stockAfterMilli])).toEqual([["INITIAL", 12_000, 12_000]]);
    await expect(createProduct(db, { clinicId: clinic.id, ...base, name: "Medio", initialStockMilli: 1500 })).rejects.toThrow(/enteros/);
    const kg = await createProduct(db, { clinicId: clinic.id, ...base, name: "A granel", unitMode: "FRACTIONAL", unitLabel: "kg", initialStockMilli: 20_500 });
    expect(kg.stockMilli).toBe(20_500);
  });

  it("editar no toca el stock y respeta la unicidad", async () => {
    const a = await seedClinic(db);
    const p = await createProduct(db, { clinicId: a.clinic.id, ...base, name: "Orig", code: "K1", initialStockMilli: 3000 });
    const q = await createProduct(db, { clinicId: a.clinic.id, ...base, name: "Otro", code: "K2" });
    const upd = await updateProduct(db, p.id, { clinicId: a.clinic.id, ...base, name: "Nuevo nombre", code: "K1", priceCents: 12_000_00 });
    expect(upd.stockMilli).toBe(3000);
    expect(upd.priceCents).toBe(12_000_00);
    await expect(updateProduct(db, q.id, { clinicId: a.clinic.id, ...base, name: "Otro", code: "K1" })).rejects.toThrow(/código K1/);
    const b = await seedClinic(db);
    await expect(updateProduct(db, p.id, { clinicId: b.clinic.id, ...base, name: "Hack" })).rejects.toThrow(/no existe/);
  });

  it("borrar: sin historia se elimina; con movimientos solo se desactiva", async () => {
    const { clinic } = await seedClinic(db);
    const clean = await createProduct(db, { clinicId: clinic.id, ...base, name: "Limpio", initialStockMilli: 1000 });
    expect(await deleteProduct(db, clinic.id, clean.id)).toEqual({ deleted: true });
    const used = await createProduct(db, { clinicId: clinic.id, ...base, name: "Usado", initialStockMilli: 1000 });
    await adjustStock(db, { clinicId: clinic.id, productId: used.id, type: "LOSS", qtyMilli: 1000 });
    expect(await deleteProduct(db, clinic.id, used.id)).toEqual({ deleted: false });
    expect((await db.product.findUniqueOrThrow({ where: { id: used.id } })).active).toBe(false);
  });

  it("listados: filtros por texto, rubro, tipo, activos y stock bajo; la búsqueda ve nombre, código y barras", async () => {
    const { clinic } = await seedClinic(db);
    const cat = await createCategory(db, clinic.id, "Alimentos");
    const a = await createProduct(db, { clinicId: clinic.id, ...base, name: "Royal Canin Adulto", code: "RC-1", barcode: "7791234567890", categoryId: cat.id, minStockMilli: 5000, initialStockMilli: 2000 });
    await createProduct(db, { clinicId: clinic.id, ...base, name: "Pipeta", initialStockMilli: 50_000, minStockMilli: 5000 });
    await createProduct(db, { clinicId: clinic.id, kind: "SERVICE", name: "Baño", priceCents: 9000_00 });
    const inactive = await createProduct(db, { clinicId: clinic.id, ...base, name: "Viejo" });
    await db.product.update({ where: { id: inactive.id }, data: { active: false } });
    expect((await listProducts(db, clinic.id)).length).toBe(3);
    expect((await listProducts(db, clinic.id, { status: "all" })).length).toBe(4);
    expect((await listProducts(db, clinic.id, { status: "inactive" })).map((p) => p.name)).toEqual(["Viejo"]);
    expect((await listProducts(db, clinic.id, { q: "royal adulto" })).map((p) => p.name)).toEqual(["Royal Canin Adulto"]);
    expect((await listProducts(db, clinic.id, { q: "7791234567890" })).length).toBe(1);
    expect((await listProducts(db, clinic.id, { kind: "SERVICE" })).map((p) => p.name)).toEqual(["Baño"]);
    expect((await listProducts(db, clinic.id, { categoryId: cat.id })).length).toBe(1);
    expect((await listProducts(db, clinic.id, { categoryId: "none" })).length).toBe(2);
    expect((await listProducts(db, clinic.id, { lowStock: true })).map((p) => p.id)).toEqual([a.id]);
    expect((await searchProducts(db, clinic.id, "rc-1")).map((p) => p.id)).toEqual([a.id]);
    expect((await posCatalog(db, clinic.id)).length).toBe(3);
  });

  it("el listado nunca mezcla clínicas", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await createProduct(db, { clinicId: b.clinic.id, ...base, name: "Secreto B" });
    expect(await listProducts(db, a.clinic.id, { q: "Secreto" })).toHaveLength(0);
    expect(await searchProducts(db, a.clinic.id, "Secreto")).toHaveLength(0);
  });

  it("ajuste masivo de precios: % redondeado a pesos, salta los de precio abierto", async () => {
    const { clinic } = await seedClinic(db);
    const p1 = await createProduct(db, { clinicId: clinic.id, ...base, name: "A", priceCents: 10_333_00 });
    const p2 = await createProduct(db, { clinicId: clinic.id, ...base, name: "B", priceCents: 1000_00 });
    const open = await createProduct(db, { clinicId: clinic.id, kind: "SERVICE", name: "Abierto", priceCents: 500_00, priceMode: "OPEN" });
    const res = await bulkAdjustPrices(db, clinic.id, [p1.id, p2.id, open.id], 10);
    expect(res.updated).toBe(2);
    expect((await db.product.findUniqueOrThrow({ where: { id: p1.id } })).priceCents).toBe(11_366_00);
    expect((await db.product.findUniqueOrThrow({ where: { id: p2.id } })).priceCents).toBe(1100_00);
    expect((await db.product.findUniqueOrThrow({ where: { id: open.id } })).priceCents).toBe(500_00);
    await expect(bulkAdjustPrices(db, clinic.id, [p1.id], 0)).rejects.toThrow(/porcentaje/);
    const other = await seedClinic(db);
    expect((await bulkAdjustPrices(db, other.clinic.id, [p1.id], 10)).updated).toBe(0); // no toca otra clínica
  });
});

describe("rubros y proveedores", () => {
  it("CRUD de rubros; borrarlo deja los productos sin rubro", async () => {
    const { clinic } = await seedClinic(db);
    const cat = await createCategory(db, clinic.id, "Juguetes");
    await expect(createCategory(db, clinic.id, "Juguetes")).rejects.toThrow(/Ya existe/);
    const p = await createProduct(db, { clinicId: clinic.id, ...base, name: "Pelota", categoryId: cat.id });
    await renameCategory(db, clinic.id, cat.id, "Juguetes y accesorios");
    expect((await listCategories(db, clinic.id))[0]).toMatchObject({ name: "Juguetes y accesorios", _count: { products: 1 } });
    await deleteCategory(db, clinic.id, cat.id);
    expect((await db.product.findUniqueOrThrow({ where: { id: p.id } })).categoryId).toBeNull();
  });

  it("proveedores: nombre único, edición aislada por clínica y borrado/desactivado", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const s = await createSupplier(db, { clinicId: a.clinic.id, name: "Distribuidora Norte", phone: " 11 5555 " });
    expect(s.phone).toBe("11 5555");
    await expect(createSupplier(db, { clinicId: a.clinic.id, name: "Distribuidora Norte" })).rejects.toThrow(/Ya tenés/);
    await createSupplier(db, { clinicId: b.clinic.id, name: "Distribuidora Norte" });
    await expect(updateSupplier(db, s.id, { clinicId: b.clinic.id, name: "Hack" })).rejects.toThrow(/no existe/);
    await updateSupplier(db, s.id, { clinicId: a.clinic.id, name: "Distribuidora Norte SA" });
    expect((await listSuppliers(db, a.clinic.id)).map((x) => x.name)).toEqual(["Distribuidora Norte SA"]);
    expect(await deleteSupplier(db, a.clinic.id, s.id)).toEqual({ deleted: true });
  });
});

describe("stock manual, kardex y stock valorizado", () => {
  it("ajuste, pérdida (siempre resta) y devolución (siempre suma) dejan saldo en el kardex", async () => {
    const { clinic } = await seedClinic(db);
    const staff = await seedStaff(db, clinic.id);
    const p = await createProduct(db, { clinicId: clinic.id, ...base, name: "Alimento", initialStockMilli: 10_000, costCents: 5000_00 });
    await adjustStock(db, { clinicId: clinic.id, productId: p.id, type: "ADJUSTMENT", qtyMilli: -2000, note: "Conteo", createdById: staff.id });
    await adjustStock(db, { clinicId: clinic.id, productId: p.id, type: "LOSS", qtyMilli: 1000, note: "Vencido" });
    await adjustStock(db, { clinicId: clinic.id, productId: p.id, type: "RETURN", qtyMilli: -3000 });
    const moves = (await listMovements(db, clinic.id, { productId: p.id })).reverse();
    expect(moves.map((m) => [m.type, m.qtyMilli, m.stockAfterMilli])).toEqual([
      ["INITIAL", 10_000, 10_000],
      ["ADJUSTMENT", -2000, 8000],
      ["LOSS", -1000, 7000],
      ["RETURN", 3000, 10_000],
    ]);
    expect(moves[1].createdBy?.name).toBe(staff.name);
    expect((await listMovements(db, clinic.id, { type: "LOSS" })).length).toBe(1);
  });

  it("rechaza cero, servicios, productos sin control y otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const p = await createProduct(db, { clinicId: a.clinic.id, ...base, name: "P" });
    const svc = await createProduct(db, { clinicId: a.clinic.id, kind: "SERVICE", name: "S", priceCents: 100_00 });
    const noTrack = await createProduct(db, { clinicId: a.clinic.id, ...base, name: "NT", trackStock: false });
    await expect(adjustStock(db, { clinicId: a.clinic.id, productId: p.id, type: "ADJUSTMENT", qtyMilli: 0 })).rejects.toThrow(/distinta de cero/);
    await expect(adjustStock(db, { clinicId: a.clinic.id, productId: svc.id, type: "ADJUSTMENT", qtyMilli: 1000 })).rejects.toThrow(/control de stock/);
    await expect(adjustStock(db, { clinicId: a.clinic.id, productId: noTrack.id, type: "ADJUSTMENT", qtyMilli: 1000 })).rejects.toThrow(/control de stock/);
    await expect(adjustStock(db, { clinicId: b.clinic.id, productId: p.id, type: "ADJUSTMENT", qtyMilli: 1000 })).rejects.toThrow(/no existe/);
  });

  it("valoriza al costo y al precio; cuenta bajos y agotados; el stock negativo no resta valor", async () => {
    const { clinic } = await seedClinic(db);
    await createProduct(db, { clinicId: clinic.id, ...base, name: "A", priceCents: 10_000_00, costCents: 6000_00, initialStockMilli: 3000, minStockMilli: 2000 });
    await createProduct(db, { clinicId: clinic.id, ...base, name: "B granel", unitMode: "FRACTIONAL", unitLabel: "kg", priceCents: 4000_00, costCents: 2500_00, initialStockMilli: 20_500, minStockMilli: 25_000 });
    const neg = await createProduct(db, { clinicId: clinic.id, ...base, name: "C", priceCents: 1000_00, costCents: 500_00, minStockMilli: 1000 });
    await db.product.update({ where: { id: neg.id }, data: { stockMilli: -2000 } });
    const { summary } = await stockOverview(db, clinic.id);
    expect(summary.trackedCount).toBe(3);
    expect(summary.valueAtCostCents).toBe(3 * 6000_00 + 20.5 * 2500_00);
    expect(summary.valueAtPriceCents).toBe(3 * 10_000_00 + 20.5 * 4000_00);
    expect(summary.lowCount).toBe(2); // B (20,5 ≤ 25) y C (-2 ≤ 1); A tiene 3 > 2
    expect(summary.outCount).toBe(1);
    expect((await lowStockProducts(db, clinic.id)).map((p) => p.name).sort()).toEqual(["B granel", "C"]);
  });
});

describe("permisos", () => {
  it("solo ADMIN gestiona inventario y anula; VET mira catálogo; RECEPTION vende", () => {
    expect(can("ADMIN", "inventory")).toBe(true);
    expect(can("VET", "inventory")).toBe(false);
    expect(can("RECEPTION", "inventory")).toBe(false);
    expect(can("VET", "inventory_view")).toBe(true);
    expect(can("RECEPTION", "inventory_view")).toBe(false);
    expect(can("ADMIN", "void_sale")).toBe(true);
    expect(can("VET", "void_sale")).toBe(false);
    expect(can("RECEPTION", "void_sale")).toBe(false);
    // lo que ya existía sigue igual
    expect(can("VET", "delete")).toBe(true);
    expect(can("RECEPTION", "delete")).toBe(false);
    expect(can("VET", "finance")).toBe(false);
    expect(can("RECEPTION", "configure")).toBe(false);
  });
  it("topes de descuento por rol", () => {
    expect(maxDiscountPct("ADMIN")).toBe(100);
    expect(maxDiscountPct("VET")).toBe(20);
    expect(maxDiscountPct("RECEPTION")).toBe(15);
  });
});

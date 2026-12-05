import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createPurchase, effectiveUnitCost, getPurchase, listPurchases, purchaseStats } from "./purchases";
import { createProduct } from "./catalog";
import { createSupplier } from "./suppliers";
import { listMovements } from "./stock";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const TZ = "America/Argentina/Buenos_Aires";
const invoiceDate = parseDateInput("2026-12-01")!;

async function setup() {
  const base = await seedClinic(db);
  const admin = await seedStaff(db, base.clinic.id);
  const c = base.clinic.id;
  const supplier = await createSupplier(db, { clinicId: c, name: "Distribuidora Sur" });
  const food = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Alimento 15 kg", priceCents: 60_000_00, costCents: 40_000_00, initialStockMilli: 2000 });
  const bulk = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Granel", unitMode: "FRACTIONAL", unitLabel: "kg", priceCents: 4_000_00, costCents: 2_000_00, initialStockMilli: 5000 });
  const svc = await createProduct(db, { clinicId: c, kind: "SERVICE", name: "Baño", priceCents: 8000_00 });
  return { ...base, admin, supplier, food, bulk, svc };
}
type S = Awaited<ReturnType<typeof setup>>;
const buy = (s: S, extra: Partial<Parameters<typeof createPurchase>[1]> & { items: Parameters<typeof createPurchase>[1]["items"] }) =>
  createPurchase(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, invoiceDate, createdById: s.admin.id, ...extra });

describe("createPurchase", () => {
  it("suma stock, actualiza costo y precio, deja el movimiento y la deuda con el proveedor", async () => {
    const s = await setup();
    const p = await buy(s, {
      invoiceNumber: "A-0001-00001234",
      items: [
        { productId: s.food.id, qtyMilli: 4000, unitCostCents: 45_000_00, newPriceCents: 68_000_00 },
        { productId: s.bulk.id, qtyMilli: 25_500, unitCostCents: 2_400_00 }, // 25,5 kg
      ],
      paidCents: 100_000_00,
      paymentMethod: "TRANSFER",
    });
    // 4 × 45.000 + 25,5 × 2.400 = 180.000 + 61.200
    expect(p.itemsTotalCents).toBe(241_200_00);
    expect(p.totalCents).toBe(241_200_00);
    expect(p.bonusCents).toBe(0);
    expect(p.paidCents).toBe(100_000_00);
    expect(p.balanceCents).toBe(141_200_00);
    const food = await db.product.findUniqueOrThrow({ where: { id: s.food.id } });
    expect(food).toMatchObject({ stockMilli: 6000, costCents: 45_000_00, priceCents: 68_000_00 });
    const bulk = await db.product.findUniqueOrThrow({ where: { id: s.bulk.id } });
    expect(bulk).toMatchObject({ stockMilli: 30_500, costCents: 2_400_00, priceCents: 4_000_00, supplierId: s.supplier.id });
    const moves = await listMovements(db, s.clinic.id, { type: "PURCHASE" });
    expect(moves).toHaveLength(2);
    expect(moves.every((m) => m.purchase?.id === p.id)).toBe(true);
    expect(moves.find((m) => m.productId === s.bulk.id)).toMatchObject({ qtyMilli: 25_500, stockAfterMilli: 30_500, unitCostCents: 2_400_00 });
    const detail = await getPurchase(db, s.clinic.id, p.id);
    expect(detail?.items).toHaveLength(2);
    expect(detail?.supplier.name).toBe("Distribuidora Sur");
  });

  it("muestra la bonificación (suma de renglones - factura) y puede prorratearla en el costo", async () => {
    const s = await setup();
    const items = [{ productId: s.food.id, qtyMilli: 2000, unitCostCents: 50_000_00 }];
    const plain = await buy(s, { items, totalCents: 90_000_00 });
    expect(plain.bonusCents).toBe(10_000_00);
    expect(plain.appliedBonus).toBe(false);
    expect((await db.product.findUniqueOrThrow({ where: { id: s.food.id } })).costCents).toBe(50_000_00);
    const net = await buy(s, { items, totalCents: 90_000_00, applyBonus: true });
    expect(net.appliedBonus).toBe(true);
    expect((await db.product.findUniqueOrThrow({ where: { id: s.food.id } })).costCents).toBe(45_000_00);
    expect((await db.purchaseItem.findFirstOrThrow({ where: { purchaseId: net.id } })).unitCostCents).toBe(50_000_00);
    const extra = await buy(s, { items, totalCents: 105_000_00 });
    expect(extra.bonusCents).toBe(-5_000_00);
    expect(effectiveUnitCost(50_000_00, 100_000_00, 90_000_00, false)).toBe(50_000_00);
    expect(effectiveUnitCost(333, 1000, 999, true)).toBe(333);
    expect(effectiveUnitCost(1000, 3000, 2000, true)).toBe(667);
  });

  it("precio abierto y servicios: no se compran ni se les cambia el precio", async () => {
    const s = await setup();
    await expect(buy(s, { items: [{ productId: s.svc.id, qtyMilli: 1000, unitCostCents: 100_00 }] })).rejects.toThrow(/servicio/);
    const open = await createProduct(db, { clinicId: s.clinic.id, kind: "PRODUCT", name: "Abierto", priceCents: 1000_00, priceMode: "OPEN" });
    await buy(s, { items: [{ productId: open.id, qtyMilli: 1000, unitCostCents: 500_00, newPriceCents: 9_999_00 }] });
    expect((await db.product.findUniqueOrThrow({ where: { id: open.id } })).priceCents).toBe(1000_00);
  });

  it("valida pagos, cantidades, productos y aislamiento entre clínicas", async () => {
    const s = await setup();
    const other = await setup();
    const one = [{ productId: s.food.id, qtyMilli: 1000, unitCostCents: 10_000_00 }];
    await expect(buy(s, { items: one, paidCents: 10_000_01, paymentMethod: "CASH" })).rejects.toThrow(/supera/);
    await expect(buy(s, { items: one, paidCents: 5_000_00 })).rejects.toThrow(/medio/);
    await expect(buy(s, { items: [] })).rejects.toThrow(/al menos un producto/);
    await expect(buy(s, { items: [{ productId: s.food.id, qtyMilli: 1500, unitCostCents: 100 }] })).rejects.toThrow(/entera/);
    await expect(buy(s, { items: [{ productId: s.food.id, qtyMilli: 0, unitCostCents: 100 }] })).rejects.toThrow(/cantidad/);
    await expect(buy(s, { items: [{ productId: s.food.id, qtyMilli: 1000, unitCostCents: -1 }] })).rejects.toThrow(/costo/);
    await expect(buy(s, { items: [{ productId: other.food.id, qtyMilli: 1000, unitCostCents: 100 }] })).rejects.toThrow(/no existe/);
    await expect(buy(s, { items: one, supplierId: other.supplier.id })).rejects.toThrow(/proveedor/);
    expect(await db.purchase.count({ where: { clinicId: s.clinic.id } })).toBe(0);
    expect((await db.product.findUniqueOrThrow({ where: { id: s.food.id } })).stockMilli).toBe(2000);
  });

  it("numera por clínica y respeta el control de stock del producto", async () => {
    const s = await setup();
    const noTrack = await createProduct(db, { clinicId: s.clinic.id, kind: "PRODUCT", name: "Sin control", priceCents: 100_00, trackStock: false });
    const a = await buy(s, { items: [{ productId: noTrack.id, qtyMilli: 3000, unitCostCents: 50_00 }] });
    const b = await buy(s, { items: [{ productId: s.food.id, qtyMilli: 1000, unitCostCents: 40_000_00 }] });
    expect([a.number, b.number]).toEqual([1, 2]);
    expect((await db.product.findUniqueOrThrow({ where: { id: noTrack.id } })).stockMilli).toBe(0);
    expect((await db.product.findUniqueOrThrow({ where: { id: noTrack.id } })).costCents).toBe(50_00);
  });
});

describe("historial y estadísticas", () => {
  it("filtra por proveedor, deuda, texto y período; las estadísticas suman por proveedor y producto", async () => {
    const s = await setup();
    const other = await setup();
    const sup2 = await createSupplier(db, { clinicId: s.clinic.id, name: "Laboratorio Norte" });
    await buy(s, { invoiceNumber: "F-1", items: [{ productId: s.food.id, qtyMilli: 2000, unitCostCents: 40_000_00 }], paidCents: 80_000_00, paymentMethod: "CASH" });
    await buy(s, { invoiceNumber: "F-2", supplierId: sup2.id, invoiceDate: parseDateInput("2026-11-10")!, items: [{ productId: s.bulk.id, qtyMilli: 10_000, unitCostCents: 2_000_00 }], paidCents: 10_000_00, paymentMethod: "CASH" });
    await buy(other, { items: [{ productId: other.food.id, qtyMilli: 1000, unitCostCents: 1_000_00 }] });

    const all = await listPurchases(db, s.clinic.id);
    expect(all.count).toBe(2);
    expect(all.totalCents).toBe(100_000_00);
    expect(all.balanceCents).toBe(10_000_00);
    expect((await listPurchases(db, s.clinic.id, { supplierId: sup2.id })).count).toBe(1);
    expect((await listPurchases(db, s.clinic.id, { withDebt: true })).items.map((p) => p.invoiceNumber)).toEqual(["F-2"]);
    expect((await listPurchases(db, s.clinic.id, { q: "Granel" })).count).toBe(1);
    expect((await listPurchases(db, s.clinic.id, { q: "F-1" })).count).toBe(1);
    const dec = { from: parseDateInput("2026-12-01")!, to: parseDateInput("2026-12-31")! };
    expect((await listPurchases(db, s.clinic.id, { range: dec, timeZone: TZ })).count).toBe(1);

    const stats = await purchaseStats(db, s.clinic.id, { from: parseDateInput("2026-11-01")!, to: parseDateInput("2026-12-31")! }, TZ);
    expect(stats).toMatchObject({ count: 2, totalCents: 100_000_00, balanceCents: 10_000_00 });
    expect(stats.bySupplier.map((x) => [x.name, x.totalCents])).toEqual([["Distribuidora Sur", 80_000_00], ["Laboratorio Norte", 20_000_00]]);
    expect(stats.topProducts[0]).toMatchObject({ name: "Alimento 15 kg", totalCents: 80_000_00 });
    expect(await getPurchase(db, other.clinic.id, all.items[0].id)).toBeNull();
  });
});

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { completeSale, getSale } from "./sales";
import { createProduct } from "./catalog";
import { createSupplier } from "./suppliers";
import { createPurchase } from "./purchases";
import { backfillPurchaseExpenses, debtors, ownerAccount, ownerBalance, payOwnerAccount, paySupplierAccount, supplierAccount, supplierDebts } from "./accounts";
import { deleteExpense, listExpenses } from "./expenses";
import { listPayments } from "./payments";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const TZ = "America/Argentina/Buenos_Aires";
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

async function setup() {
  const base = await seedClinic(db);
  const admin = await seedStaff(db, base.clinic.id, "ADMIN");
  const c = base.clinic.id;
  const food = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Alimento", code: "A1", priceCents: 10_000_00, costCents: 6_000_00, paymentCategory: "PETSHOP", initialStockMilli: 100_000 });
  const consult = await createProduct(db, { clinicId: c, kind: "SERVICE", name: "Consulta", code: "C1", priceCents: 5_000_00, paymentCategory: "CONSULTATION" });
  const supplier = await createSupplier(db, { clinicId: c, name: "Proveedor Uno" });
  return { ...base, admin, food, consult, supplier };
}
type S = Awaited<ReturnType<typeof setup>>;

/** Venta a cuenta: `qty` alimentos (10.000 c/u) y se cobra `paid` en el acto. */
const onAccount = (s: S, qty: number, paid: number, at: Date, ownerId = s.owner.id) =>
  completeSale(db, {
    clinicId: s.clinic.id,
    createdById: s.admin.id,
    maxDiscountPct: 100,
    ownerId,
    at,
    lines: [{ productId: s.food.id, qtyMilli: qty * 1000 }],
    payments: paid > 0 ? [{ method: "CASH", amountCents: paid }] : [],
  });

describe("cuenta corriente de clientes", () => {
  it("el pago a cuenta se reparte FIFO entre las ventas con saldo y deja Payment por cada una", async () => {
    const s = await setup();
    const a = await onAccount(s, 3, 0, daysAgo(40)); // debe 30.000
    const b = await onAccount(s, 2, 5_000_00, daysAgo(10)); // debe 15.000
    expect(await ownerBalance(db, s.clinic.id, s.owner.id)).toBe(45_000_00);

    const r = await payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "CASH", amountCents: 20_000_00 }, { method: "TRANSFER", amountCents: 15_000_00 }], createdById: s.admin.id });
    expect(r.paidCents).toBe(35_000_00);
    expect(r.remainingCents).toBe(10_000_00);
    expect(r.allocations).toEqual([
      { saleId: a.id, number: a.number, amountCents: 30_000_00, settled: true },
      { saleId: b.id, number: b.number, amountCents: 5_000_00, settled: false },
    ]);
    const sa = await getSale(db, s.clinic.id, a.id);
    const sb = await getSale(db, s.clinic.id, b.id);
    expect(sa?.balanceCents).toBe(0);
    expect(sb?.balanceCents).toBe(10_000_00);
    expect(sb?.paidCents).toBe(10_000_00);
    // Cobros: los Payment nuevos suman exactamente lo pagado, con los medios elegidos
    const pays = await listPayments(db, s.clinic.id, {});
    expect(pays.totalCents).toBe(5_000_00 + 35_000_00);
    const byMethod = await db.payment.groupBy({ by: ["method"], where: { clinicId: s.clinic.id }, _sum: { amountCents: true } });
    expect(Object.fromEntries(byMethod.map((m) => [m.method, m._sum.amountCents]))).toEqual({ CASH: 25_000_00, TRANSFER: 15_000_00 });
    expect(await db.payment.count({ where: { saleId: a.id } })).toBeGreaterThanOrEqual(2);
  });

  it("rechaza pagar de más, sin deuda, montos inválidos y medio inexistente (y no deja nada a medias)", async () => {
    const s = await setup();
    await expect(payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "CASH", amountCents: 100 }] })).rejects.toThrow(/no tiene deuda/);
    await onAccount(s, 1, 0, daysAgo(2));
    await expect(payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "CASH", amountCents: 10_000_01 }] })).rejects.toThrow(/supera/);
    await expect(payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "CASH", amountCents: -5 }] })).rejects.toThrow();
    await expect(payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "BITCOIN", amountCents: 100 }] })).rejects.toThrow(/medio/);
    await expect(payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [] })).rejects.toThrow();
    expect(await ownerBalance(db, s.clinic.id, s.owner.id)).toBe(10_000_00);
    expect(await db.payment.count({ where: { clinicId: s.clinic.id } })).toBe(0);
  });

  it("el pago de a poco se redondea sin perder centavos y termina en saldo cero", async () => {
    const s = await setup();
    const sale = await completeSale(db, { clinicId: s.clinic.id, ownerId: s.owner.id, maxDiscountPct: 100, lines: [{ productId: s.food.id, qtyMilli: 3000 }], discount: { mode: "PCT", value: 7 }, payments: [], at: daysAgo(5) });
    const total = sale.totalCents;
    let paid = 0;
    for (const part of [Math.floor(total / 3), Math.floor(total / 3)]) {
      await payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "DEBIT", amountCents: part }] });
      paid += part;
    }
    await payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "DEBIT", amountCents: total - paid }] });
    expect(await ownerBalance(db, s.clinic.id, s.owner.id)).toBe(0);
    const agg = await db.payment.aggregate({ where: { saleId: sale.id }, _sum: { amountCents: true } });
    expect(agg._sum.amountCents).toBe(total);
  });

  it("el libro mayor muestra débitos de ventas a cuenta, créditos de pagos y un saldo que coincide con las ventas", async () => {
    const s = await setup();
    await onAccount(s, 3, 10_000_00, daysAgo(50)); // a cuenta 20.000
    await onAccount(s, 1, 0, daysAgo(20)); // a cuenta 10.000
    await onAccount(s, 1, 10_000_00, daysAgo(15)); // contado: no entra al libro
    await payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "CASH", amountCents: 5_000_00 }], at: new Date() });
    const acc = (await ownerAccount(db, s.clinic.id, s.owner.id, TZ))!;
    expect(acc.ledger.map((l) => [l.kind, l.amountCents])).toEqual([["DEBIT", 20_000_00], ["DEBIT", 10_000_00], ["CREDIT", 5_000_00]]);
    expect(acc.ledger.map((l) => l.balanceCents)).toEqual([20_000_00, 30_000_00, 25_000_00]);
    expect(acc.balanceCents).toBe(25_000_00);
    expect(acc.ledger.at(-1)!.balanceCents).toBe(acc.balanceCents);
    // FIFO: el pago bajó la más vieja → la deuda de 50 días ahora es de 15.000
    expect(acc.open.map((o) => o.balanceCents)).toEqual([15_000_00, 10_000_00]);
    expect(acc.aging).toEqual({ "0-30": 10_000_00, "31-60": 15_000_00, "61-90": 0, "90+": 0 });
    expect(acc.oldestDays).toBe(50);
  });

  it("un cobro de venta borrado a mano aparece como ajuste y el libro igual cierra con el saldo", async () => {
    const s = await setup();
    await onAccount(s, 2, 0, daysAgo(9));
    await payOwnerAccount(db, { clinicId: s.clinic.id, ownerId: s.owner.id, payments: [{ method: "CASH", amountCents: 8_000_00 }] });
    await db.payment.deleteMany({ where: { clinicId: s.clinic.id } }); // alguien lo borró desde Cobros
    const acc = (await ownerAccount(db, s.clinic.id, s.owner.id, TZ))!;
    expect(acc.ledger.at(-1)!.balanceCents).toBe(acc.balanceCents);
    expect(acc.ledger.some((l) => l.type === "ADJUSTMENT")).toBe(true);
  });

  it("ranking de deudores: ordena por monto, mide la antigüedad y arma los tramos", async () => {
    const s = await setup();
    const o2 = await db.owner.create({ data: { clinicId: s.clinic.id, firstName: "Beto", lastName: "Gómez", phone: "11 5555-1234" } });
    const o3 = await db.owner.create({ data: { clinicId: s.clinic.id, firstName: "Cora", lastName: "Paz" } });
    await onAccount(s, 1, 0, daysAgo(100)); // Ana: 10.000 de hace 100 días
    await onAccount(s, 1, 0, daysAgo(3)); // Ana: +10.000 reciente
    await onAccount(s, 5, 0, daysAgo(45), o2.id); // Beto: 50.000
    await onAccount(s, 2, 20_000_00, daysAgo(1), o3.id); // Cora: sin deuda
    const d = await debtors(db, s.clinic.id, TZ);
    expect(d.rows.map((r) => r.name)).toEqual(["Beto Gómez", "Ana Test"]);
    expect(d.rows[0]).toMatchObject({ balanceCents: 50_000_00, oldestDays: 45, phone: "11 5555-1234", salesCount: 1 });
    expect(d.rows[1]).toMatchObject({ balanceCents: 20_000_00, oldestDays: 100, salesCount: 2 });
    expect(d.rows[1].aging).toEqual({ "0-30": 10_000_00, "31-60": 0, "61-90": 0, "90+": 10_000_00 });
    expect(d.totalCents).toBe(70_000_00);
    expect(d.aging).toEqual({ "0-30": 10_000_00, "31-60": 50_000_00, "61-90": 0, "90+": 10_000_00 });
  });

  it("aislamiento entre clínicas: no se ve ni se cobra la deuda de otra clínica", async () => {
    const a = await setup();
    const b = await setup();
    await onAccount(a, 2, 0, daysAgo(4));
    expect((await debtors(db, b.clinic.id, TZ)).rows).toHaveLength(0);
    expect(await ownerAccount(db, b.clinic.id, a.owner.id, TZ)).toBeNull();
    expect(await ownerBalance(db, b.clinic.id, a.owner.id)).toBe(0);
    await expect(payOwnerAccount(db, { clinicId: b.clinic.id, ownerId: a.owner.id, payments: [{ method: "CASH", amountCents: 100 }] })).rejects.toThrow(/no existe/);
    expect(await ownerBalance(db, a.clinic.id, a.owner.id)).toBe(20_000_00);
  });

  it("las ventas anuladas no cuentan como deuda", async () => {
    const s = await setup();
    const sale = await onAccount(s, 2, 0, daysAgo(4));
    const { voidSale } = await import("./sales");
    await voidSale(db, { clinicId: s.clinic.id, saleId: sale.id, voidedById: s.admin.id });
    expect(await ownerBalance(db, s.clinic.id, s.owner.id)).toBe(0);
    expect((await debtors(db, s.clinic.id, TZ)).rows).toHaveLength(0);
  });
});

describe("compras y egresos", () => {
  const buy = (s: S, qty: number, unitCost: number, paid: number, invoiceDaysAgo: number, method = "CASH", inv?: string) =>
    createPurchase(db, {
      clinicId: s.clinic.id,
      supplierId: s.supplier.id,
      invoiceNumber: inv ?? null,
      invoiceDate: new Date(Date.UTC(...(([d]) => [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12] as const)([daysAgo(invoiceDaysAgo)]))),
      items: [{ productId: s.food.id, qtyMilli: qty * 1000, unitCostCents: unitCost }],
      paidCents: paid,
      paymentMethod: paid > 0 ? method : null,
      createdById: s.admin.id,
      at: daysAgo(invoiceDaysAgo),
    });

  it("lo que se paga al crear la compra queda como un egreso atado a la compra (misma transacción)", async () => {
    const s = await setup();
    const p = await buy(s, 10, 6_000_00, 20_000_00, 3, "TRANSFER", "A-0001");
    const ex = await db.expense.findMany({ where: { clinicId: s.clinic.id } });
    expect(ex).toHaveLength(1);
    expect(ex[0]).toMatchObject({ amountCents: 20_000_00, category: "SUPPLIER", method: "TRANSFER", supplierId: s.supplier.id, purchaseId: p.id, createdById: s.admin.id });
    expect(ex[0].description).toContain("Factura A-0001");
    expect(p.balanceCents).toBe(40_000_00);
  });

  it("compra sin pago no genera egreso, y si falla la compra no queda egreso huérfano", async () => {
    const s = await setup();
    await buy(s, 1, 1_000_00, 0, 1);
    expect(await db.expense.count({ where: { clinicId: s.clinic.id } })).toBe(0);
    await expect(
      createPurchase(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, invoiceDate: new Date(), items: [{ productId: "no-existe", qtyMilli: 1000, unitCostCents: 100 }], paidCents: 50, paymentMethod: "CASH" }),
    ).rejects.toThrow();
    expect(await db.expense.count({ where: { clinicId: s.clinic.id } })).toBe(0);
    expect(await db.purchase.count({ where: { clinicId: s.clinic.id } })).toBe(1);
  });

  it("pago a proveedor FIFO: reparte entre compras, crea egresos con proveedor y compra, y baja la deuda", async () => {
    const s = await setup();
    const p1 = await buy(s, 5, 6_000_00, 0, 60); // 30.000
    const p2 = await buy(s, 4, 6_000_00, 4_000_00, 20); // 24.000, paga 4.000 → debe 20.000
    const r = await paySupplierAccount(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, payments: [{ method: "CASH", amountCents: 35_000_00 }], createdById: s.admin.id });
    expect(r.allocations.map((a) => [a.number, a.amountCents, a.settled])).toEqual([[p1.number, 30_000_00, true], [p2.number, 5_000_00, false]]);
    expect(r.remainingCents).toBe(15_000_00);
    const after = await db.purchase.findMany({ where: { clinicId: s.clinic.id }, orderBy: { number: "asc" } });
    expect(after.map((p) => p.balanceCents)).toEqual([0, 15_000_00]);
    expect(after.map((p) => p.paidCents)).toEqual([30_000_00, 9_000_00]);
    const exp = await listExpenses(db, s.clinic.id, { supplierId: s.supplier.id });
    expect(exp.totalCents).toBe(4_000_00 + 35_000_00);
    expect(exp.items.every((e) => e.category === "SUPPLIER" && e.purchaseId)).toBe(true);
    const acc = (await supplierAccount(db, s.clinic.id, s.supplier.id, TZ))!;
    expect(acc.balanceCents).toBe(15_000_00);
    expect(acc.ledger.at(-1)!.balanceCents).toBe(15_000_00);
    expect(acc.ledger.some((l) => l.type === "ADJUSTMENT")).toBe(false);
    expect(acc.totalPurchasedCents).toBe(54_000_00);
    expect(acc.totalPaidCents).toBe(39_000_00);
  });

  it("paga una compra puntual, rechaza pagar de más y valida el medio", async () => {
    const s = await setup();
    const p1 = await buy(s, 1, 6_000_00, 0, 30);
    const p2 = await buy(s, 1, 6_000_00, 0, 5);
    await paySupplierAccount(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, purchaseId: p2.id, payments: [{ method: "TRANSFER", amountCents: 6_000_00 }] });
    const rows = await db.purchase.findMany({ where: { clinicId: s.clinic.id }, orderBy: { number: "asc" } });
    expect(rows.map((p) => p.balanceCents)).toEqual([6_000_00, 0]);
    await expect(paySupplierAccount(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, purchaseId: p2.id, payments: [{ method: "CASH", amountCents: 1 }] })).rejects.toThrow(/no tiene deuda/);
    await expect(paySupplierAccount(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, payments: [{ method: "CASH", amountCents: 6_000_01 }] })).rejects.toThrow(/supera/);
    await expect(paySupplierAccount(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, payments: [{ method: "X", amountCents: 5 }] })).rejects.toThrow(/medio/);
    expect(rows[0].id).toBe(p1.id);
  });

  it("borrar el egreso de un pago devuelve la deuda al proveedor", async () => {
    const s = await setup();
    const p = await buy(s, 2, 6_000_00, 0, 5);
    await paySupplierAccount(db, { clinicId: s.clinic.id, supplierId: s.supplier.id, payments: [{ method: "CASH", amountCents: 12_000_00 }] });
    const e = await db.expense.findFirstOrThrow({ where: { clinicId: s.clinic.id } });
    await deleteExpense(db, s.clinic.id, e.id);
    const after = await db.purchase.findUniqueOrThrow({ where: { id: p.id } });
    expect([after.paidCents, after.balanceCents]).toEqual([0, 12_000_00]);
  });

  it("deuda con proveedores: total, ranking y antigüedad; aislamiento entre clínicas", async () => {
    const s = await setup();
    const other = await setup();
    await buy(s, 5, 6_000_00, 0, 70);
    await buy(s, 1, 6_000_00, 0, 2);
    const d = await supplierDebts(db, s.clinic.id, TZ);
    expect(d.totalCents).toBe(36_000_00);
    expect(d.rows[0]).toMatchObject({ name: "Proveedor Uno", balanceCents: 36_000_00, purchasesCount: 2, oldestDays: 70 });
    expect(d.aging).toMatchObject({ "0-30": 6_000_00, "61-90": 30_000_00 });
    expect((await supplierDebts(db, other.clinic.id, TZ)).rows).toHaveLength(0);
    expect(await supplierAccount(db, other.clinic.id, s.supplier.id, TZ)).toBeNull();
    await expect(paySupplierAccount(db, { clinicId: other.clinic.id, supplierId: s.supplier.id, payments: [{ method: "CASH", amountCents: 1 }] })).rejects.toThrow(/no existe/);
  });

  it("backfill: crea el egreso que falta para compras viejas ya pagadas y no duplica", async () => {
    const s = await setup();
    const p = await buy(s, 2, 6_000_00, 5_000_00, 8, "DEBIT");
    await db.expense.deleteMany({ where: { purchaseId: p.id } }); // como estaban las compras de la Fase 11
    expect(await backfillPurchaseExpenses(db, s.clinic.id)).toBe(1);
    expect(await backfillPurchaseExpenses(db, s.clinic.id)).toBe(0);
    const e = await db.expense.findFirstOrThrow({ where: { purchaseId: p.id } });
    expect(e).toMatchObject({ amountCents: 5_000_00, method: "DEBIT", category: "SUPPLIER" });
  });
});

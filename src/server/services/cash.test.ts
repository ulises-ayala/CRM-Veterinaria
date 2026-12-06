import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createExpense, deleteExpense, listExpenses, updateExpense } from "./expenses";
import { createPayment } from "./payments";
import { closeCash, currentShift, listClosures, movementsByMethod } from "./cash";
import { cashFlow, economicSnapshot, flowGranularity } from "./cashflow";
import { completeSale } from "./sales";
import { createProduct } from "./catalog";
import { createSupplier } from "./suppliers";
import { createPurchase } from "./purchases";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";
import { dayRange, toDateOnly, todayDate } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});
const TZ = "America/Argentina/Buenos_Aires";
const ago = (ms: number) => new Date(Date.now() - ms);
/**
 * "Hace ms" pero sin salir del día de hoy en la zona de la clínica: el turno sin cierre previo arranca a las 00:00,
 * así que cerca de la medianoche "hace 2 horas" sería ayer. Comprime los intervalos manteniendo el orden.
 */
const inToday = (ms: number) => {
  const now = Date.now();
  const start = dayRange(todayDate(TZ), TZ).start.getTime();
  const scale = Math.min(1, (now - start) / (6 * H));
  return new Date(now - ms * scale);
};
const H = 3_600_000;

async function setup() {
  const base = await seedClinic(db);
  const admin = await seedStaff(db, base.clinic.id, "ADMIN");
  return { ...base, admin, c: base.clinic.id };
}
type S = Awaited<ReturnType<typeof setup>>;
const exp = (s: S, amountCents: number, o: Partial<Parameters<typeof createExpense>[1]> = {}) =>
  createExpense(db, { clinicId: s.c, amountCents, category: "RENT", method: "CASH", paidAt: new Date(), createdById: s.admin.id, ...o }, TZ);
const inc = (s: S, amountCents: number, o: Partial<Parameters<typeof createPayment>[1]> = {}) =>
  createPayment(db, { clinicId: s.c, amountCents, category: "CONSULTATION", method: "CASH", paidAt: new Date(), ...o }, TZ);

describe("egresos", () => {
  it("crea, edita y borra; valida monto, concepto, medio, fecha futura y proveedor de otra clínica", async () => {
    const s = await setup();
    const e = await exp(s, 250_000_00, { description: "  Alquiler diciembre  " });
    expect(e.description).toBe("Alquiler diciembre");
    const up = await updateExpense(db, e.id, { clinicId: s.c, amountCents: 260_000_00, category: "UTILITIES", method: "TRANSFER", paidAt: e.paidAt }, TZ);
    expect([up.amountCents, up.category, up.method]).toEqual([260_000_00, "UTILITIES", "TRANSFER"]);
    await expect(exp(s, 0)).rejects.toThrow(/mayor a cero/);
    await expect(exp(s, 1.5)).rejects.toThrow();
    await expect(exp(s, 100, { category: "NOPE" })).rejects.toThrow(/concepto/);
    await expect(exp(s, 100, { method: "NOPE" })).rejects.toThrow(/medio/);
    await expect(exp(s, 100, { category: "SUPPLIER" })).rejects.toThrow(/proveedores/);
    await expect(exp(s, 100, { paidAt: new Date(Date.now() + 3 * 86_400_000) })).rejects.toThrow(/futura/);
    const other = await setup();
    const sup = await createSupplier(db, { clinicId: other.c, name: "Ajeno" });
    await expect(exp(s, 100, { supplierId: sup.id })).rejects.toThrow(/proveedor no existe/);
    await deleteExpense(db, s.c, e.id);
    expect(await db.expense.count({ where: { clinicId: s.c } })).toBe(0);
  });

  it("no se editan los pagos a proveedores y no se toca un egreso de otra clínica", async () => {
    const s = await setup();
    const sup = await createSupplier(db, { clinicId: s.c, name: "P" });
    const linked = await db.expense.create({ data: { clinicId: s.c, amountCents: 100, category: "SUPPLIER", method: "CASH", supplierId: sup.id } });
    await expect(updateExpense(db, linked.id, { clinicId: s.c, amountCents: 200, category: "RENT", method: "CASH", paidAt: new Date() }, TZ)).rejects.toThrow(/proveedor/);
    const other = await setup();
    const e = await exp(other, 500);
    await expect(deleteExpense(db, s.c, e.id)).rejects.toThrow(/no existe/);
    await expect(updateExpense(db, e.id, { clinicId: s.c, amountCents: 1, category: "RENT", method: "CASH", paidAt: new Date() }, TZ)).rejects.toThrow(/no existe/);
  });

  it("filtra por período, concepto, medio, texto y restringe conceptos; suma los totales", async () => {
    const s = await setup();
    await exp(s, 100_000, { category: "RENT", method: "TRANSFER", description: "Alquiler local" });
    await exp(s, 20_000, { category: "SUPPLIES", method: "CASH", description: "Gasas y guantes" });
    await exp(s, 5_000, { category: "SUPPLIES", method: "CASH", paidAt: ago(40 * 24 * H) });
    const today = todayDate(TZ);
    const all = await listExpenses(db, s.c, {});
    expect(all.totalCents).toBe(125_000);
    const week = await listExpenses(db, s.c, { range: { from: today, to: today }, timeZone: TZ });
    expect(week.count).toBe(2);
    expect((await listExpenses(db, s.c, { category: "SUPPLIES" })).totalCents).toBe(25_000);
    expect((await listExpenses(db, s.c, { method: "TRANSFER" })).count).toBe(1);
    expect((await listExpenses(db, s.c, { q: "guantes" })).count).toBe(1);
    expect((await listExpenses(db, s.c, { onlyCategories: ["SUPPLIES"] })).totalCents).toBe(25_000);
    expect((await listExpenses(db, s.c, { onlyCategories: ["SUPPLIES"], category: "RENT" })).count).toBe(0);
  });

  it("aislamiento: cada clínica ve solo lo suyo", async () => {
    const a = await setup();
    const b = await setup();
    await exp(a, 777);
    expect((await listExpenses(db, b.c, {})).count).toBe(0);
    expect((await listExpenses(db, a.c, {})).totalCents).toBe(777);
  });
});

describe("cierre de caja", () => {
  it("el esperado es fondo + cobros en efectivo - egresos en efectivo; solo cuenta el efectivo", async () => {
    const s = await setup();
    await inc(s, 80_000_00, { paidAt: inToday(2 * H) });
    await inc(s, 30_000_00, { method: "TRANSFER", paidAt: inToday(2 * H) });
    await exp(s, 12_000_00, { paidAt: inToday(1 * H) });
    await exp(s, 9_000_00, { method: "DEBIT", paidAt: inToday(1 * H) });
    const shift = await currentShift(db, s.c, TZ);
    expect(shift.openingCents).toBe(0);
    expect(shift.cashIncomeCents).toBe(80_000_00);
    expect(shift.cashExpenseCents).toBe(12_000_00);
    expect(shift.expectedCents).toBe(68_000_00);
    expect(shift.income.TRANSFER).toBe(30_000_00);
    expect(shift.expense.DEBIT).toBe(9_000_00);
  });

  it("cierra sin diferencia, deja historial y el turno siguiente arranca con lo contado y desde el cierre", async () => {
    const s = await setup();
    await inc(s, 50_000_00, { paidAt: inToday(3 * H) });
    const c1 = await closeCash(db, { clinicId: s.c, countedCents: 50_000_00, closedById: s.admin.id, timeZone: TZ, at: inToday(2 * H) });
    expect(c1).toMatchObject({ expectedCents: 50_000_00, differenceCents: 0, openingCents: 0, countedCents: 50_000_00 });
    // Lo que pasó antes del cierre no vuelve a contar; lo nuevo sí
    await inc(s, 10_000_00, { paidAt: inToday(1 * H) });
    await exp(s, 4_000_00, { paidAt: inToday(1 * H) });
    const shift = await currentShift(db, s.c, TZ);
    expect(shift.sinceIsClosure).toBe(true);
    expect(shift.openingCents).toBe(50_000_00);
    expect(shift.expectedCents).toBe(56_000_00);
    const c2 = await closeCash(db, { clinicId: s.c, countedCents: 56_000_00, closedById: s.admin.id, timeZone: TZ });
    expect(c2.openingCents).toBe(50_000_00);
    expect(c2.periodStart?.getTime()).toBe(c1.closedAt.getTime());
    const hist = await listClosures(db, s.c);
    expect(hist.map((h) => h.id)).toEqual([c2.id, c1.id]);
    expect(hist[0].closedBy?.name).toBe(s.admin.name);
    expect(JSON.parse(c2.summary!).income.CASH).toBe(10_000_00);
  });

  it("con diferencia exige nota; guarda faltante y sobrante con signo", async () => {
    const s = await setup();
    await inc(s, 20_000_00, { paidAt: inToday(2 * H) });
    await expect(closeCash(db, { clinicId: s.c, countedCents: 19_000_00, timeZone: TZ })).rejects.toThrow(/nota/);
    const short = await closeCash(db, { clinicId: s.c, countedCents: 19_000_00, note: "Faltó un vuelto", timeZone: TZ, at: inToday(1 * H) });
    expect(short.differenceCents).toBe(-1_000_00);
    expect(short.note).toBe("Faltó un vuelto");
    await inc(s, 1_000_00, { paidAt: inToday(30 * 60_000) });
    const over = await closeCash(db, { clinicId: s.c, countedCents: 21_000_00, note: "Propina", timeZone: TZ });
    expect(over.expectedCents).toBe(20_000_00);
    expect(over.differenceCents).toBe(1_000_00);
  });

  it("permite fondo inicial manual, valida montos y no deja cerrar en el pasado", async () => {
    const s = await setup();
    const c = await closeCash(db, { clinicId: s.c, countedCents: 15_000_00, openingCents: 15_000_00, timeZone: TZ, at: inToday(2 * H) });
    expect(c.expectedCents).toBe(15_000_00);
    await expect(closeCash(db, { clinicId: s.c, countedCents: -1, timeZone: TZ })).rejects.toThrow(/válido/);
    await expect(closeCash(db, { clinicId: s.c, countedCents: 1.5, timeZone: TZ })).rejects.toThrow(/válido/);
    await expect(closeCash(db, { clinicId: s.c, countedCents: 0, openingCents: -5, timeZone: TZ, note: "x1x" })).rejects.toThrow();
    await expect(closeCash(db, { clinicId: s.c, countedCents: 15_000_00, timeZone: TZ, at: inToday(5 * H) })).rejects.toThrow(/más reciente/);
  });

  it("aislamiento: el cierre y los movimientos de otra clínica no cuentan", async () => {
    const a = await setup();
    const b = await setup();
    await inc(a, 9_000_00, { paidAt: inToday(H) });
    const sb = await currentShift(db, b.c, TZ);
    expect(sb.expectedCents).toBe(0);
    await closeCash(db, { clinicId: a.c, countedCents: 9_000_00, timeZone: TZ });
    expect((await listClosures(db, b.c)).length).toBe(0);
    const m = await movementsByMethod(db, b.c, null, new Date());
    expect(m.incomeCents + m.expenseCents).toBe(0);
  });
});

describe("flujo de caja y posición económica", () => {
  it("ingresos vs egresos del período, por concepto y por medio, con resultado neto", async () => {
    const s = await setup();
    await inc(s, 100_000_00, { category: "CONSULTATION", method: "CASH" });
    await inc(s, 60_000_00, { category: "PETSHOP", method: "TRANSFER" });
    await exp(s, 70_000_00, { category: "RENT", method: "TRANSFER" });
    await exp(s, 10_000_00, { category: "SUPPLIES", method: "CASH" });
    await inc(s, 999_00, { paidAt: ago(100 * 24 * H) }); // fuera del período
    const today = todayDate(TZ);
    const range = { from: toDateOnly(ago(10 * 24 * H), TZ), to: today };
    const f = await cashFlow(db, s.c, { range, timeZone: TZ });
    expect(f.incomeCents).toBe(160_000_00);
    expect(f.expenseCents).toBe(80_000_00);
    expect(f.netCents).toBe(80_000_00);
    expect(f.incomeByCategory.map((r) => r.key)).toEqual(["CONSULTATION", "PETSHOP"]);
    expect(f.expenseByCategory[0]).toMatchObject({ key: "RENT", amountCents: 70_000_00 });
    expect(f.expenseByMethod.find((r) => r.key === "CASH")?.amountCents).toBe(10_000_00);
    expect(f.granularity).toBe("day");
    expect(f.series.reduce((n, p) => n + p.incomeCents, 0)).toBe(160_000_00);
    expect(f.series.reduce((n, p) => n + p.expenseCents, 0)).toBe(80_000_00);
    expect(Math.round(f.incomeByCategory[0].share * 100)).toBe(63);
  });

  it("rangos largos se agrupan por mes", () => {
    const d = (m: number, day: number) => new Date(Date.UTC(2026, m, day, 12));
    expect(flowGranularity({ from: d(0, 1), to: d(5, 30) })).toBe("month");
    expect(flowGranularity({ from: d(5, 1), to: d(5, 30) })).toBe("day");
  });

  it("posición: resultado + a cobrar - a pagar, y el stock a costo aparte", async () => {
    const s = await setup();
    const food = await createProduct(db, { clinicId: s.c, kind: "PRODUCT", name: "Alimento", code: "A", priceCents: 10_000_00, costCents: 6_000_00, paymentCategory: "PETSHOP", initialStockMilli: 10_000 });
    const sup = await createSupplier(db, { clinicId: s.c, name: "Prov" });
    await createPurchase(db, { clinicId: s.c, supplierId: sup.id, invoiceDate: new Date(), items: [{ productId: food.id, qtyMilli: 5000, unitCostCents: 6_000_00 }], paidCents: 10_000_00, paymentMethod: "CASH", createdById: s.admin.id });
    await completeSale(db, { clinicId: s.c, ownerId: s.owner.id, maxDiscountPct: 100, lines: [{ productId: food.id, qtyMilli: 2000 }], payments: [{ method: "CASH", amountCents: 5_000_00 }] });
    const today = todayDate(TZ);
    const snap = await economicSnapshot(db, s.c, { range: { from: today, to: today }, timeZone: TZ });
    expect(snap.flow.incomeCents).toBe(5_000_00);
    expect(snap.flow.expenseCents).toBe(10_000_00); // el pago de la compra
    expect(snap.receivableCents).toBe(15_000_00);
    expect(snap.payableCents).toBe(20_000_00); // compra de 30.000 con 10.000 pagados
    expect(snap.stockCents).toBe(13 * 6_000_00); // 10 + 5 - 2 unidades a costo
    expect(snap.baseCents).toBe(-5_000_00 + 15_000_00 - 20_000_00);
    expect(snap.withStockCents).toBe(snap.baseCents + 13 * 6_000_00);
    // Otra clínica no ve nada de esto
    const o = await setup();
    const snapO = await economicSnapshot(db, o.c, { range: { from: today, to: today }, timeZone: TZ });
    expect([snapO.receivableCents, snapO.payableCents, snapO.stockCents, snapO.baseCents]).toEqual([0, 0, 0, 0]);
  });
});

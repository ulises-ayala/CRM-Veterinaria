import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { cancelOpenSale, completeSale, getEventOrder, getSale, listPendingSales, listSales, ownerSales, paySaleBalance, petSales, salesSummary, saveOpenSale, upsertEventOrder, voidSale } from "./sales";
import { createProduct } from "./catalog";
import { listMovements } from "./stock";
import { financeSummary, listPayments } from "./payments";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";
import { todayDate } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const TZ = "America/Argentina/Buenos_Aires";

/** Clínica con un admin, un alimento por unidad (stock 10), uno a granel (kg), un servicio y un medicamento. */
async function setup() {
  const base = await seedClinic(db);
  const admin = await seedStaff(db, base.clinic.id, "ADMIN");
  const c = base.clinic.id;
  const food = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Alimento 3 kg", code: "ALI3", barcode: "7790000000011", priceCents: 20_000_00, costCents: 12_000_00, paymentCategory: "PETSHOP", initialStockMilli: 10_000, minStockMilli: 2000 });
  const bulk = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Alimento a granel", code: "GRA", unitMode: "FRACTIONAL", unitLabel: "kg", priceCents: 4_000_00, costCents: 2_500_00, paymentCategory: "PETSHOP", initialStockMilli: 20_000 });
  const consult = await createProduct(db, { clinicId: c, kind: "SERVICE", name: "Consulta", code: "CON", priceCents: 30_000_00, paymentCategory: "CONSULTATION" });
  const med = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Antiparasitario", code: "ANT", priceCents: 9_999_99, costCents: 5_000_00, paymentCategory: "MEDICATION", initialStockMilli: 5000 });
  return { ...base, admin, food, bulk, consult, med };
}

type S = Awaited<ReturnType<typeof setup>>;
const sale = (s: S, extra: Partial<Parameters<typeof completeSale>[1]> & { lines: Parameters<typeof completeSale>[1]["lines"] }) =>
  completeSale(db, { clinicId: s.clinic.id, createdById: s.admin.id, maxDiscountPct: 100, ...extra });

const stockOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stockMilli;
// Hoy en la zona de la clínica (no en UTC: de 21 a 24 h en Argentina ya es mañana en UTC).
const today = () => todayDate(TZ);

describe("completeSale", () => {
  it("vende un producto por código y uno fraccionado a un cliente con dos medios de pago", async () => {
    const s = await setup();
    const result = await sale(s, {
      ownerId: s.owner.id,
      lines: [
        { productId: s.food.id, qtyMilli: 2000 },
        { productId: s.bulk.id, qtyMilli: 1500 }, // 1,5 kg
      ],
      payments: [{ method: "CASH", amountCents: 30_000_00 }, { method: "DEBIT", amountCents: 16_000_00 }],
    });
    // 2 × 20.000 + 1,5 × 4.000 = 46.000
    expect(result.totalCents).toBe(46_000_00);
    expect(result.paidCents).toBe(46_000_00);
    expect(result.balanceCents).toBe(0);
    expect(result.status).toBe("COMPLETED");
    expect(result.number).toBe(1);
    expect(await stockOf(s.food.id)).toBe(8000);
    expect(await stockOf(s.bulk.id)).toBe(18_500);
    const moves = await listMovements(db, s.clinic.id, { type: "SALE" });
    expect(moves.map((m) => m.qtyMilli).sort((a, b) => a - b)).toEqual([-2000, -1500]);
    expect(moves.every((m) => m.sale?.id === result.id)).toBe(true);
    const items = await db.saleItem.findMany({ where: { saleId: result.id } });
    expect(items.map((i) => i.lineTotalCents).sort((a, b) => a - b)).toEqual([6_000_00, 40_000_00]);
    expect(items.find((i) => i.productId === s.bulk.id)?.costCents).toBe(2_500_00); // costo congelado para el margen
  });

  it("crea Payment con saleId, uno por medio y categoría; Cobros y Análisis los ven y cierran", async () => {
    const s = await setup();
    const sold = await sale(s, {
      ownerId: s.owner.id,
      petId: s.pet.id,
      lines: [{ productId: s.food.id, qtyMilli: 1000 }, { productId: s.consult.id, qtyMilli: 1000 }, { productId: s.med.id, qtyMilli: 1000 }],
      payments: [{ method: "CASH", amountCents: 25_000_00 }, { method: "MERCADOPAGO", amountCents: 34_999_99 }],
    });
    expect(sold.totalCents).toBe(59_999_99);
    const pays = await db.payment.findMany({ where: { saleId: sold.id } });
    expect(pays.reduce((n, p) => n + p.amountCents, 0)).toBe(59_999_99);
    expect(pays.every((p) => p.ownerId === s.owner.id && p.petId === s.pet.id && p.description === "Venta N° 0001")).toBe(true);
    const byMethod = (m: string) => pays.filter((p) => p.method === m).reduce((n, p) => n + p.amountCents, 0);
    expect(byMethod("CASH")).toBe(25_000_00);
    expect(byMethod("MERCADOPAGO")).toBe(34_999_99);
    const byCat = (c: string) => pays.filter((p) => p.category === c).reduce((n, p) => n + p.amountCents, 0);
    expect(byCat("PETSHOP")).toBe(20_000_00);
    expect(byCat("CONSULTATION")).toBe(30_000_00);
    expect(byCat("MEDICATION")).toBe(9_999_99);
    const sum = await financeSummary(db, s.clinic.id, { range: { from: today(), to: today() }, timeZone: TZ });
    expect(sum.totalCents).toBe(59_999_99);
    expect(sum.byCategory.find((r) => r.key === "CONSULTATION")?.amountCents).toBe(30_000_00);
    expect(sum.byMethod.find((r) => r.key === "CASH")?.amountCents).toBe(25_000_00);
    expect((await listPayments(db, s.clinic.id, { q: "Firulais" })).count).toBe(pays.length);
  });

  it("consumidor final: sin cliente ni mascota, paga todo", async () => {
    const s = await setup();
    const sold = await sale(s, { lines: [{ productId: s.food.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 20_000_00 }] });
    expect(sold.ownerId).toBeNull();
    await expect(sale(s, { lines: [{ productId: s.food.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 5_000_00 }] })).rejects.toThrow(/saldo a cuenta/);
    await expect(sale(s, { lines: [{ productId: s.food.id, qtyMilli: 1000 }] })).rejects.toThrow(/saldo a cuenta/);
  });

  it("pago parcial deja saldo y exige cliente; después se cobra el resto con más Payment del mismo comprobante", async () => {
    const s = await setup();
    const sold = await sale(s, {
      ownerId: s.owner.id,
      lines: [{ productId: s.food.id, qtyMilli: 1000 }, { productId: s.consult.id, qtyMilli: 1000 }],
      payments: [{ method: "CASH", amountCents: 20_000_00 }],
    });
    expect(sold.paidCents).toBe(20_000_00);
    expect(sold.balanceCents).toBe(30_000_00);
    const partial = await db.payment.findMany({ where: { saleId: sold.id } });
    expect(partial.reduce((n, p) => n + p.amountCents, 0)).toBe(20_000_00);

    await expect(paySaleBalance(db, { clinicId: s.clinic.id, saleId: sold.id, payments: [{ method: "CASH", amountCents: 30_000_01 }] })).rejects.toThrow(/supera/);
    const mid = await paySaleBalance(db, { clinicId: s.clinic.id, saleId: sold.id, payments: [{ method: "TRANSFER", amountCents: 10_000_00 }] });
    expect(mid.balanceCents).toBe(20_000_00);
    const done = await paySaleBalance(db, { clinicId: s.clinic.id, saleId: sold.id, payments: [{ method: "DEBIT", amountCents: 20_000_00 }] });
    expect(done.balanceCents).toBe(0);
    expect(done.paidCents).toBe(50_000_00);
    const pays = await db.payment.findMany({ where: { saleId: sold.id } });
    const byCat = (c: string) => pays.filter((p) => p.category === c).reduce((n, p) => n + p.amountCents, 0);
    expect(byCat("PETSHOP")).toBe(20_000_00);
    expect(byCat("CONSULTATION")).toBe(30_000_00);
    await expect(paySaleBalance(db, { clinicId: s.clinic.id, saleId: sold.id, payments: [{ method: "CASH", amountCents: 1 }] })).rejects.toThrow(/no tiene saldo/);
  });

  it("repartos con centavos impares no pierden ni inventan plata", async () => {
    const s = await setup();
    const sold = await sale(s, {
      ownerId: s.owner.id,
      lines: [{ productId: s.food.id, qtyMilli: 3000, discountPct: 7 }, { productId: s.bulk.id, qtyMilli: 333 }, { productId: s.med.id, qtyMilli: 1000 }, { productId: s.consult.id, qtyMilli: 1000 }],
      discount: { mode: "AMOUNT", value: 1234_57 },
      payments: [{ method: "CASH", amountCents: 33_333_33 }, { method: "CREDIT", amountCents: 12_345_67 }, { method: "TRANSFER", amountCents: 1_11 }],
    });
    const pays = await db.payment.findMany({ where: { saleId: sold.id } });
    expect(pays.reduce((n, p) => n + p.amountCents, 0)).toBe(sold.paidCents);
    expect(sold.paidCents).toBe(33_333_33 + 12_345_67 + 1_11);
    expect(sold.balanceCents).toBe(sold.totalCents - sold.paidCents);
    expect(pays.every((p) => p.amountCents > 0)).toBe(true);
    const items = await db.saleItem.findMany({ where: { saleId: sold.id } });
    expect(items.reduce((n, i) => n + i.lineTotalCents, 0)).toBe(sold.subtotalCents);
    expect(sold.subtotalCents - sold.discountCents).toBe(sold.totalCents);
  });

  it("usa el precio del catálogo (con promo) e ignora el que manda el cliente; el abierto exige precio", async () => {
    const s = await setup();
    const promo = await createProduct(db, { clinicId: s.clinic.id, kind: "PRODUCT", name: "En oferta", priceCents: 10_000_00, promoDiscountPct: 25 });
    const open = await createProduct(db, { clinicId: s.clinic.id, kind: "SERVICE", name: "Varios", priceCents: 0, priceMode: "OPEN", descriptionMode: "OPEN" });
    const sold = await sale(s, {
      ownerId: s.owner.id,
      lines: [
        { productId: promo.id, qtyMilli: 1000, unitPriceCents: 1 },
        { productId: open.id, qtyMilli: 1000, unitPriceCents: 3_500_00, description: "Corte de uñas" },
      ],
      payments: [{ method: "CASH", amountCents: 11_000_00 }],
    });
    expect(sold.totalCents).toBe(7_500_00 + 3_500_00);
    const items = await db.saleItem.findMany({ where: { saleId: sold.id } });
    expect(items.find((i) => i.productId === promo.id)).toMatchObject({ unitPriceCents: 7_500_00, listPriceCents: 10_000_00 });
    expect(items.find((i) => i.productId === open.id)?.description).toBe("Corte de uñas");
    await expect(sale(s, { ownerId: s.owner.id, lines: [{ productId: open.id, qtyMilli: 1000 }], payments: [] })).rejects.toThrow(/precio/);
    expect((await listMovements(db, s.clinic.id, { productId: open.id })).length).toBe(0);
  });

  it("valida cantidades: enteras por unidad, fraccionables a 3 decimales, positivas", async () => {
    const s = await setup();
    const pay = [{ method: "CASH", amountCents: 100_000_00 }];
    await expect(sale(s, { lines: [{ productId: s.food.id, qtyMilli: 1500 }], payments: pay })).rejects.toThrow(/unidad entera/);
    await expect(sale(s, { lines: [{ productId: s.food.id, qtyMilli: 0 }], payments: pay })).rejects.toThrow(/cantidad/);
    await expect(sale(s, { lines: [{ productId: s.food.id, qtyMilli: -1000 }], payments: pay })).rejects.toThrow(/cantidad/);
    await expect(sale(s, { lines: [{ productId: s.bulk.id, qtyMilli: 0.5 }], payments: pay })).rejects.toThrow(/cantidad/);
    await expect(sale(s, { lines: [], payments: pay })).rejects.toThrow(/al menos un producto/);
    const ok = await sale(s, { lines: [{ productId: s.bulk.id, qtyMilli: 1 }], payments: [{ method: "CASH", amountCents: 4_00 }] }); // 1 g → $ 0,04
    expect(ok.totalCents).toBe(4_00);
    expect(await stockOf(s.bulk.id)).toBe(19_999);
  });

  it("deja el stock negativo si se vende de más (no frena el mostrador) y lo registra", async () => {
    const s = await setup();
    await sale(s, { lines: [{ productId: s.med.id, qtyMilli: 6000 }], payments: [{ method: "CASH", amountCents: 59_999_94 }] });
    expect(await stockOf(s.med.id)).toBe(-1000);
    const last = (await listMovements(db, s.clinic.id, { productId: s.med.id }))[0];
    expect(last.stockAfterMilli).toBe(-1000);
  });

  it("rechaza productos desactivados, de otra clínica, totales en cero y cobrar de más; no deja nada a medias", async () => {
    const s = await setup();
    const other = await setup();
    await expect(sale(s, { lines: [{ productId: other.food.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 20_000_00 }] })).rejects.toThrow(/no existe/);
    await db.product.update({ where: { id: s.food.id }, data: { active: false } });
    await expect(sale(s, { lines: [{ productId: s.food.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 20_000_00 }] })).rejects.toThrow(/desactivado/);
    await expect(sale(s, { ownerId: s.owner.id, lines: [{ productId: s.consult.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 30_000_01 }] })).rejects.toThrow(/supera el total/);
    await expect(sale(s, { ownerId: s.owner.id, lines: [{ productId: s.consult.id, qtyMilli: 1000, discountPct: 100 }] })).rejects.toThrow(/mayor a cero/);
    await expect(sale(s, { lines: [{ productId: s.consult.id, qtyMilli: 1000 }], payments: [{ method: "BITCOIN", amountCents: 30_000_00 }] })).rejects.toThrow(/medio de pago/);
    expect(await db.sale.count({ where: { clinicId: s.clinic.id } })).toBe(0);
    expect(await db.payment.count({ where: { clinicId: s.clinic.id } })).toBe(0);
  });

  it("cliente, mascota y vendedor tienen que ser de la clínica y coherentes", async () => {
    const s = await setup();
    const other = await setup();
    const line = [{ productId: s.consult.id, qtyMilli: 1000 }];
    const pay = [{ method: "CASH", amountCents: 30_000_00 }];
    await expect(sale(s, { lines: line, payments: pay, ownerId: other.owner.id })).rejects.toThrow(/cliente no existe/);
    await expect(sale(s, { lines: line, payments: pay, petId: other.pet.id })).rejects.toThrow(/mascota no existe/);
    await expect(sale(s, { lines: line, payments: pay, sellerId: other.admin.id })).rejects.toThrow(/vendedor/);
    const stranger = await db.owner.create({ data: { clinicId: s.clinic.id, firstName: "Otra", lastName: "Persona" } });
    await expect(sale(s, { lines: line, payments: pay, ownerId: stranger.id, petId: s.pet.id })).rejects.toThrow(/no pertenece/);
    const viaPet = await sale(s, { lines: line, payments: pay, petId: s.pet.id });
    expect(viaPet.ownerId).toBe(s.owner.id);
  });

  it("numera correlativo por clínica", async () => {
    const a = await setup();
    const b = await setup();
    const pay = [{ method: "CASH", amountCents: 20_000_00 }];
    const a1 = await sale(a, { lines: [{ productId: a.food.id, qtyMilli: 1000 }], payments: pay });
    const a2 = await sale(a, { lines: [{ productId: a.food.id, qtyMilli: 1000 }], payments: pay });
    const b1 = await sale(b, { lines: [{ productId: b.food.id, qtyMilli: 1000 }], payments: pay });
    expect([a1.number, a2.number, b1.number]).toEqual([1, 2, 1]);
  });
});

describe("tope de descuentos por rol", () => {
  it("RECEPTION (15%) rechaza 16% global y acepta 15%; cuenta renglón + global juntos; ADMIN no tiene tope", async () => {
    const s = await setup();
    const line = [{ productId: s.consult.id, qtyMilli: 1000 }];
    const pay = (c: number) => [{ method: "CASH", amountCents: c }];
    await expect(sale(s, { lines: line, discount: { mode: "PCT", value: 16 }, payments: pay(25_200_00), maxDiscountPct: 15 })).rejects.toThrow(/permite hasta 15%/);
    const ok = await sale(s, { lines: line, discount: { mode: "PCT", value: 15 }, payments: pay(25_500_00), maxDiscountPct: 15 });
    expect(ok.totalCents).toBe(25_500_00);
    await expect(sale(s, { lines: [{ productId: s.consult.id, qtyMilli: 1000, discountPct: 10 }], discount: { mode: "PCT", value: 10 }, payments: pay(24_300_00), maxDiscountPct: 15 })).rejects.toThrow(/19%/);
    await expect(sale(s, { lines: line, discount: { mode: "AMOUNT", value: 4_600_00 }, payments: pay(25_400_00), maxDiscountPct: 15 })).rejects.toThrow(/permite hasta/);
    const big = await sale(s, { lines: line, discount: { mode: "PCT", value: 60 }, payments: pay(12_000_00), maxDiscountPct: 100 });
    expect(big.totalCents).toBe(12_000_00);
  });

  it("la promo del catálogo no cuenta como descuento manual", async () => {
    const s = await setup();
    const promo = await createProduct(db, { clinicId: s.clinic.id, kind: "SERVICE", name: "Promo 30", priceCents: 10_000_00, promoDiscountPct: 30 });
    const ok = await sale(s, { lines: [{ productId: promo.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 7_000_00 }], maxDiscountPct: 0 });
    expect(ok.totalCents).toBe(7_000_00);
  });
});

describe("voidSale", () => {
  it("restaura el stock, devuelve los cobros (analítica consistente) y deja la auditoría", async () => {
    const s = await setup();
    const sold = await sale(s, {
      ownerId: s.owner.id,
      lines: [{ productId: s.food.id, qtyMilli: 2000 }, { productId: s.bulk.id, qtyMilli: 2500 }, { productId: s.consult.id, qtyMilli: 1000 }],
      payments: [{ method: "CASH", amountCents: 50_000_00 }, { method: "DEBIT", amountCents: 30_000_00 }],
    });
    expect(await stockOf(s.food.id)).toBe(8000);
    const before = await financeSummary(db, s.clinic.id, { range: { from: today(), to: today() }, timeZone: TZ });
    expect(before.totalCents).toBe(80_000_00);

    const voided = await voidSale(db, { clinicId: s.clinic.id, saleId: sold.id, voidedById: s.admin.id, reason: "Error de carga" });
    expect(voided.status).toBe("VOIDED");
    expect(voided.voidReason).toBe("Error de carga");
    expect(voided.voidedById).toBe(s.admin.id);
    expect(voided.balanceCents).toBe(0);
    expect(await stockOf(s.food.id)).toBe(10_000);
    expect(await stockOf(s.bulk.id)).toBe(20_000);
    const types = (await listMovements(db, s.clinic.id, { productId: s.food.id })).map((m) => m.type);
    expect(types).toEqual(["VOID", "SALE", "INITIAL"]);
    expect(await db.payment.count({ where: { saleId: sold.id } })).toBe(0);
    const after = await financeSummary(db, s.clinic.id, { range: { from: today(), to: today() }, timeZone: TZ });
    expect(after.totalCents).toBe(0);
    const audit = JSON.parse(voided.voidedPayments!) as { amountCents: number; method: string }[];
    expect(audit.reduce((n, p) => n + p.amountCents, 0)).toBe(80_000_00);
    expect(new Set(audit.map((p) => p.method))).toEqual(new Set(["CASH", "DEBIT"]));
    expect((await listSales(db, s.clinic.id, { status: "VOIDED" })).items.map((x) => x.id)).toEqual([sold.id]);
    expect((await listSales(db, s.clinic.id, { status: "COMPLETED" })).count).toBe(0);
  });

  it("no se anula dos veces, ni una pendiente, ni la de otra clínica; los servicios no mueven stock", async () => {
    const s = await setup();
    const other = await setup();
    const sold = await sale(s, { lines: [{ productId: s.consult.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 30_000_00 }] });
    await expect(voidSale(db, { clinicId: other.clinic.id, saleId: sold.id })).rejects.toThrow(/no existe/);
    await voidSale(db, { clinicId: s.clinic.id, saleId: sold.id });
    await expect(voidSale(db, { clinicId: s.clinic.id, saleId: sold.id })).rejects.toThrow(/ya está anulada/);
    expect((await listMovements(db, s.clinic.id, { productId: s.consult.id })).length).toBe(0);
    const open = await saveOpenSale(db, { clinicId: s.clinic.id, createdById: s.admin.id, maxDiscountPct: 100, lines: [{ productId: s.consult.id, qtyMilli: 1000 }] });
    await expect(voidSale(db, { clinicId: s.clinic.id, saleId: open.id })).rejects.toThrow(/cobradas/);
  });

  it("anular una venta con saldo a cuenta y cobros posteriores devuelve todo", async () => {
    const s = await setup();
    const sold = await sale(s, { ownerId: s.owner.id, lines: [{ productId: s.consult.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 10_000_00 }] });
    await paySaleBalance(db, { clinicId: s.clinic.id, saleId: sold.id, payments: [{ method: "CASH", amountCents: 5_000_00 }] });
    const v = await voidSale(db, { clinicId: s.clinic.id, saleId: sold.id });
    expect(JSON.parse(v.voidedPayments!).reduce((n: number, p: { amountCents: number }) => n + p.amountCents, 0)).toBe(15_000_00);
    expect(await db.payment.count({ where: { saleId: sold.id } })).toBe(0);
  });
});

describe("comandas y preventas", () => {
  it("la comanda de una atención queda abierta sin tocar stock ni caja; se reemplaza; se cobra desde Pendientes", async () => {
    const s = await setup();
    const et = await db.eventType.findFirstOrThrow({ where: { clinicId: s.clinic.id } });
    const ev = await db.event.create({ data: { clinicId: s.clinic.id, petId: s.pet.id, eventTypeId: et.id, date: new Date() } });
    const base = { clinicId: s.clinic.id, createdById: s.admin.id, sellerId: s.admin.id, eventId: ev.id, maxDiscountPct: 15 } as const;
    const first = await upsertEventOrder(db, { ...base, lines: [{ productId: s.consult.id, qtyMilli: 1000 }] });
    expect(first.sale).toMatchObject({ status: "OPEN", source: "ORDER", ownerId: s.owner.id, petId: s.pet.id, eventId: ev.id, totalCents: 30_000_00, balanceCents: 30_000_00, paidCents: 0 });
    expect(await db.payment.count({ where: { clinicId: s.clinic.id } })).toBe(0);
    const second = await upsertEventOrder(db, { ...base, lines: [{ productId: s.consult.id, qtyMilli: 1000 }, { productId: s.med.id, qtyMilli: 2000 }] });
    expect(second.sale?.id).toBe(first.sale?.id);
    expect(second.sale?.totalCents).toBe(30_000_00 + 2 * 9_999_99);
    expect(await db.sale.count({ where: { clinicId: s.clinic.id } })).toBe(1);
    expect(await stockOf(s.med.id)).toBe(5000);
    const pending = await listPendingSales(db, s.clinic.id);
    expect(pending).toHaveLength(1);
    expect(pending[0].event?.id).toBe(ev.id);
    expect((await getEventOrder(db, s.clinic.id, ev.id))?.items).toHaveLength(2);

    const done = await completeSale(db, {
      clinicId: s.clinic.id, saleId: second.sale!.id, createdById: s.admin.id, maxDiscountPct: 15,
      lines: [{ productId: s.consult.id, qtyMilli: 1000 }, { productId: s.med.id, qtyMilli: 2000 }],
      payments: [{ method: "CASH", amountCents: 49_999_98 }],
    });
    expect(done).toMatchObject({ id: first.sale!.id, status: "COMPLETED", source: "ORDER", number: 1, balanceCents: 0 });
    expect(await stockOf(s.med.id)).toBe(3000);
    expect(await db.payment.count({ where: { saleId: done.id } })).toBeGreaterThan(0);
    expect(await listPendingSales(db, s.clinic.id)).toHaveLength(0);
    await expect(upsertEventOrder(db, { ...base, lines: [{ productId: s.consult.id, qtyMilli: 1000 }] })).rejects.toThrow(/ya se cobró/);
    await expect(completeSale(db, { clinicId: s.clinic.id, saleId: done.id, maxDiscountPct: 15, lines: [{ productId: s.consult.id, qtyMilli: 1000 }], payments: [{ method: "CASH", amountCents: 30_000_00 }] })).rejects.toThrow(/ya no está pendiente/);
  });

  it("sin renglones descarta la comanda; la atención tiene que ser de la clínica", async () => {
    const s = await setup();
    const other = await setup();
    const et = await db.eventType.findFirstOrThrow({ where: { clinicId: s.clinic.id } });
    const ev = await db.event.create({ data: { clinicId: s.clinic.id, petId: s.pet.id, eventTypeId: et.id, date: new Date() } });
    const base = { clinicId: s.clinic.id, createdById: s.admin.id, eventId: ev.id, maxDiscountPct: 15 } as const;
    await upsertEventOrder(db, { ...base, lines: [{ productId: s.consult.id, qtyMilli: 1000 }] });
    expect((await upsertEventOrder(db, { ...base, lines: [] })).sale).toBeNull();
    expect(await listPendingSales(db, s.clinic.id)).toHaveLength(0);
    expect((await db.sale.findFirstOrThrow({ where: { clinicId: s.clinic.id } })).status).toBe("CANCELLED");
    await expect(upsertEventOrder(db, { ...base, clinicId: other.clinic.id, lines: [{ productId: other.consult.id, qtyMilli: 1000 }] })).rejects.toThrow(/atención no existe/);
  });

  it("preventa con vendedor: pendiente, editable, descartable y aislada por clínica", async () => {
    const s = await setup();
    const other = await setup();
    const seller = await seedStaff(db, s.clinic.id, "RECEPTION");
    const pre = await saveOpenSale(db, { clinicId: s.clinic.id, createdById: s.admin.id, sellerId: seller.id, ownerId: s.owner.id, maxDiscountPct: 15, lines: [{ productId: s.food.id, qtyMilli: 2000 }], note: "Pasa a buscar a las 18" });
    expect(pre).toMatchObject({ status: "OPEN", source: "PRESALE", sellerId: seller.id, totalCents: 40_000_00 });
    const edited = await saveOpenSale(db, { clinicId: s.clinic.id, saleId: pre.id, createdById: s.admin.id, sellerId: seller.id, ownerId: s.owner.id, maxDiscountPct: 15, lines: [{ productId: s.food.id, qtyMilli: 1000 }] });
    expect(edited.totalCents).toBe(20_000_00);
    expect(await db.saleItem.count({ where: { saleId: pre.id } })).toBe(1);
    await expect(cancelOpenSale(db, other.clinic.id, pre.id)).rejects.toThrow(/no existe/);
    await cancelOpenSale(db, s.clinic.id, pre.id);
    await expect(cancelOpenSale(db, s.clinic.id, pre.id)).rejects.toThrow(/pendientes/);
    expect(await listPendingSales(db, other.clinic.id)).toHaveLength(0);
  });
});

describe("consultas", () => {
  it("lista, filtra, resume por vendedor y no cruza clínicas", async () => {
    const s = await setup();
    const other = await setup();
    const rec = await seedStaff(db, s.clinic.id, "RECEPTION");
    const pay = (c: number) => [{ method: "CASH", amountCents: c }];
    const a = await sale(s, { sellerId: s.admin.id, ownerId: s.owner.id, petId: s.pet.id, lines: [{ productId: s.consult.id, qtyMilli: 1000 }], payments: pay(30_000_00) });
    await sale(s, { sellerId: rec.id, lines: [{ productId: s.food.id, qtyMilli: 1000 }], payments: pay(20_000_00) });
    const c = await sale(s, { sellerId: rec.id, ownerId: s.owner.id, lines: [{ productId: s.food.id, qtyMilli: 2000 }], payments: pay(10_000_00) });
    await sale(other, { lines: [{ productId: other.food.id, qtyMilli: 1000 }], payments: pay(20_000_00) });

    const all = await listSales(db, s.clinic.id);
    expect(all.count).toBe(3);
    expect(all.totalCents).toBe(90_000_00);
    expect(all.balanceCents).toBe(30_000_00);
    expect((await listSales(db, s.clinic.id, { sellerId: rec.id })).count).toBe(2);
    expect((await listSales(db, s.clinic.id, { onlyWithBalance: true })).items.map((x) => x.id)).toEqual([c.id]);
    expect((await listSales(db, s.clinic.id, { q: "Firulais" })).items.map((x) => x.id)).toEqual([a.id]);
    expect((await listSales(db, s.clinic.id, { q: "N° 2" })).items.map((x) => x.number)).toEqual([2]);
    expect((await listSales(db, s.clinic.id, { q: "consulta" })).count).toBe(1);

    const sum = await salesSummary(db, s.clinic.id, { from: today(), to: today() }, TZ);
    expect(sum.totalCents).toBe(90_000_00);
    expect(sum.sellers.find((x) => x.sellerId === rec.id)).toMatchObject({ count: 2, totalCents: 60_000_00 });
    expect(await getSale(db, other.clinic.id, a.id)).toBeNull();
    expect((await getSale(db, s.clinic.id, a.id))?.items).toHaveLength(1);
    expect((await ownerSales(db, s.clinic.id, s.owner.id)).length).toBe(2);
    expect((await petSales(db, s.clinic.id, s.pet.id)).length).toBe(1);
    expect(await ownerSales(db, other.clinic.id, s.owner.id)).toHaveLength(0);
  });
});

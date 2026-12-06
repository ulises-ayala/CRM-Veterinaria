import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { addDays, localToInstant, toDateOnly } from "@/lib/dates";
import {
  addStayCharge,
  addStayEntry,
  addStayOrder,
  admitStay,
  cancelStay,
  checkInReservation,
  dischargePreview,
  dischargeStay,
  resolveDose,
  saveStayCharges,
  stopStayOrder,
  updateStay,
} from "./stays";
import { activeStayCount, getStayDetail, listBoard, listStayHistory, loadPendingDoses, petCurrentStay, stayCalendar, stayHomeSummary } from "./stay-queries";
import { getOwnerStay, getStayReport, listOwnerStays, sendStayReport } from "./stay-report";
import { createKennel, deleteKennel, listKennels, updateKennel } from "./kennels";
import { createProduct } from "./catalog";
import { listPendingSales, pendingSalesCount } from "./sales";
import { ownerBalance } from "./accounts";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const TZ = "America/Argentina/Buenos_Aires";
const H = 3_600_000;
// Instante fijo a mediodía local: ningún cálculo cruza la medianoche local ni depende de la hora a la que corre el test.
const NOW = localToInstant("2027-03-10", "12:00", TZ)!;
const at = (d: string, t: string) => localToInstant(d, t, TZ)!;

async function setup() {
  const base = await seedClinic(db);
  const c = base.clinic.id;
  const admin = await seedStaff(db, c, "ADMIN");
  const vet = await seedStaff(db, c, "VET");
  const rate = await createProduct(db, { clinicId: c, kind: "SERVICE", name: "Internación por día", code: "INT", priceCents: 10_000_00, paymentCategory: "HOSPITALIZATION" });
  const drug = await createProduct(db, { clinicId: c, kind: "PRODUCT", name: "Suero 500 ml", code: "SUE", priceCents: 2_500_00, costCents: 1_000_00, paymentCategory: "MEDICATION", initialStockMilli: 10_000 });
  const consult = await createProduct(db, { clinicId: c, kind: "SERVICE", name: "Ecografía", code: "ECO", priceCents: 8_000_00, paymentCategory: "LAB" });
  const k1 = await createKennel(db, c, { name: "Box 1", area: "HOSPITAL", size: "M", active: true });
  const k2 = await createKennel(db, c, { name: "Box 2", area: "HOSPITAL", size: "M", active: true });
  const pet2 = await db.pet.create({ data: { clinicId: c, name: "Michi", species: "CAT", sex: "FEMALE", owners: { create: { ownerId: base.owner.id, isPrimary: true } } } });
  return { ...base, admin, vet, rate, drug, consult, k1, k2, pet2 };
}
type S = Awaited<ReturnType<typeof setup>>;

const admit = (s: S, extra: Partial<Parameters<typeof admitStay>[1]> = {}) =>
  admitStay(db, { clinicId: s.clinic.id, petId: s.pet.id, kind: "HOSPITALIZATION", reason: "Gastroenteritis", createdById: s.vet.id, dailyRateProductId: s.rate.id, now: NOW, ...extra });
const stockOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stockMilli;

describe("ingreso: una estadía en curso por mascota", () => {
  it("no permite dos estadías en curso de la misma mascota", async () => {
    const s = await setup();
    await admit(s);
    await expect(admit(s)).rejects.toThrow(/ya está internada/);
    await expect(admit(s, { kind: "BOARDING", reason: null })).rejects.toThrow(/ya está/);
    // otra mascota sí
    await expect(admit(s, { petId: s.pet2.id })).resolves.toMatchObject({ status: "ACTIVE" });
  });

  it("la internación exige motivo; la guardería no", async () => {
    const s = await setup();
    await expect(admit(s, { reason: " " })).rejects.toThrow(/motivo/);
    await expect(admit(s, { kind: "BOARDING", reason: null })).resolves.toMatchObject({ kind: "BOARDING" });
  });

  it("guarda el dueño principal y el responsable; el responsable debe ser ADMIN o VET de la clínica", async () => {
    const s = await setup();
    const reception = await seedStaff(db, s.clinic.id, "RECEPTION");
    await expect(admit(s, { responsibleId: reception.id })).rejects.toThrow(/responsable/);
    const stay = await admit(s, { responsibleId: s.vet.id });
    expect(stay.ownerId).toBe(s.owner.id);
    expect(stay.responsibleId).toBe(s.vet.id);
  });

  it("una mascota fallecida no se interna", async () => {
    const s = await setup();
    await db.pet.update({ where: { id: s.pet.id }, data: { deceased: true } });
    await expect(admit(s)).rejects.toThrow(/recuerdo/);
  });

  it("la tarifa diaria tiene que ser un servicio de precio fijo del catálogo", async () => {
    const s = await setup();
    await expect(admit(s, { dailyRateProductId: s.drug.id })).rejects.toThrow(/tarifa/);
    const open = await createProduct(db, { clinicId: s.clinic.id, kind: "SERVICE", name: "Abierto", code: "ABI", priceMode: "OPEN", priceCents: 0, paymentCategory: "OTHER" });
    await expect(admit(s, { dailyRateProductId: open.id })).rejects.toThrow(/precio fijo/);
  });

  it("la internación no se reserva y la reserva tiene que ser futura", async () => {
    const s = await setup();
    await expect(admit(s, { reserve: true, admittedAt: addDays(NOW, 3) })).rejects.toThrow(/Solo la guardería/);
    await expect(admit(s, { kind: "BOARDING", reserve: true, admittedAt: addDays(NOW, -1) })).rejects.toThrow(/más adelante/);
    await expect(admit(s, { kind: "BOARDING", reserve: true })).rejects.toThrow(/fecha de ingreso/);
    await expect(admit(s, { kind: "BOARDING", admittedAt: addDays(NOW, 2) })).rejects.toThrow(/futura/);
    const r = await admit(s, { kind: "BOARDING", reason: null, reserve: true, admittedAt: addDays(NOW, 7), expectedDischargeAt: addDays(NOW, 10) });
    expect(r.status).toBe("RESERVED");
  });
});

describe("ocupación de jaulas", () => {
  it("dos estadías en curso no comparten jaula y al dar el alta se libera", async () => {
    const s = await setup();
    const a = await admit(s, { kennelId: s.k1.id });
    await expect(admit(s, { petId: s.pet2.id, kennelId: s.k1.id })).rejects.toThrow(/Box 1.*ocupada por Firulais/);
    await admit(s, { petId: s.pet2.id, kennelId: s.k2.id });
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: a.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "Resuelto", now: NOW });
    await db.stay.deleteMany({ where: { petId: s.pet2.id } });
    await expect(admit(s, { petId: s.pet2.id, kennelId: s.k1.id })).resolves.toMatchObject({ kennelId: s.k1.id });
  });

  it("las reservas no pueden pisarse en fechas pero sí ir una a continuación de la otra", async () => {
    const s = await setup();
    const base = { kind: "BOARDING", reason: null, reserve: true, kennelId: s.k1.id } as const;
    await admit(s, { ...base, admittedAt: addDays(NOW, 5), expectedDischargeAt: addDays(NOW, 8) });
    await expect(admit(s, { ...base, petId: s.pet2.id, admittedAt: addDays(NOW, 7), expectedDischargeAt: addDays(NOW, 9) })).rejects.toThrow(/reservada en esas fechas/);
    await expect(admit(s, { ...base, petId: s.pet2.id, admittedAt: addDays(NOW, 8), expectedDischargeAt: addDays(NOW, 10) })).resolves.toMatchObject({ status: "RESERVED" });
  });

  it("una reserva choca con una estadía en curso sin salida prevista", async () => {
    const s = await setup();
    await admit(s, { kennelId: s.k1.id });
    await expect(admit(s, { petId: s.pet2.id, kind: "BOARDING", reason: null, reserve: true, kennelId: s.k1.id, admittedAt: addDays(NOW, 3), expectedDischargeAt: addDays(NOW, 4) })).rejects.toThrow(/ocupada/);
  });

  it("no se usa una jaula desactivada ni la de otra clínica", async () => {
    const s = await setup();
    const o = await setup();
    await updateKennel(db, s.clinic.id, s.k2.id, { name: "Box 2", area: "HOSPITAL", size: "M", active: false });
    await expect(admit(s, { kennelId: s.k2.id })).rejects.toThrow(/desactivada/);
    await expect(admit(s, { kennelId: o.k1.id })).rejects.toThrow(/jaula no existe/);
  });

  it("el check-in de una reserva ocupa la jaula y falla si ya está ocupada", async () => {
    const s = await setup();
    const r = await admit(s, { kind: "BOARDING", reason: null, reserve: true, kennelId: s.k1.id, admittedAt: addDays(NOW, 2), expectedDischargeAt: addDays(NOW, 5) });
    await admit(s, { petId: s.pet2.id, kennelId: s.k1.id, kind: "BOARDING", reason: null });
    await expect(checkInReservation(db, { clinicId: s.clinic.id, stayId: r.id, now: NOW })).rejects.toThrow(/ocupada/);
    const moved = await checkInReservation(db, { clinicId: s.clinic.id, stayId: r.id, kennelId: s.k2.id, now: NOW });
    expect(moved.status).toBe("ACTIVE");
    expect(moved.admittedAt.getTime()).toBe(NOW.getTime());
    expect(moved.kennelId).toBe(s.k2.id);
    await expect(checkInReservation(db, { clinicId: s.clinic.id, stayId: r.id, now: NOW })).rejects.toThrow(/Solo se puede ingresar una reserva/);
  });

  it("cambiar de jaula respeta la ocupación", async () => {
    const s = await setup();
    const a = await admit(s, { kennelId: s.k1.id });
    await admit(s, { petId: s.pet2.id, kennelId: s.k2.id });
    await expect(updateStay(db, { clinicId: s.clinic.id, stayId: a.id, kennelId: s.k2.id })).rejects.toThrow(/ocupada/);
    const k3 = await createKennel(db, s.clinic.id, { name: "Box 3", area: "ISOLATION", size: "S", active: true });
    await expect(updateStay(db, { clinicId: s.clinic.id, stayId: a.id, kennelId: k3.id })).resolves.toMatchObject({ kennelId: k3.id });
  });
});

describe("jaulas (configuración)", () => {
  it("nombre único por clínica, y una jaula con historia no se elimina", async () => {
    const s = await setup();
    await expect(createKennel(db, s.clinic.id, { name: "Box 1", area: "HOSPITAL", size: "M", active: true })).rejects.toThrow(/Ya existe/);
    await expect(createKennel(db, s.clinic.id, { name: "", area: "HOSPITAL", size: "M", active: true })).rejects.toThrow(/nombre/);
    await expect(createKennel(db, s.clinic.id, { name: "X", area: "NOPE", size: "M", active: true })).rejects.toThrow(/área/);
    await admit(s, { kennelId: s.k1.id });
    await expect(deleteKennel(db, s.clinic.id, s.k1.id)).rejects.toThrow(/ya tuvo pacientes/);
    await expect(updateKennel(db, s.clinic.id, s.k1.id, { name: "Box 1", area: "HOSPITAL", size: "M", active: false })).rejects.toThrow(/paciente en esa jaula/);
    await expect(deleteKennel(db, s.clinic.id, s.k2.id)).resolves.toBeUndefined();
    expect((await listKennels(db, s.clinic.id)).map((k) => k.name)).toEqual(["Box 1"]);
  });
});

describe("evolución clínica", () => {
  it("guarda signos vitales, valida rangos y un peso crea el pesaje en la ficha", async () => {
    const s = await setup();
    const stay = await admit(s);
    const e = await addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "VITALS", temperatureC: 39.8, heartRate: 130, respRate: 28, weightKg: 12.4, painScore: 2, mucous: "PALE", hydration: "MILD", appetite: "REDUCED", text: "Decaído", now: NOW });
    expect(e).toMatchObject({ temperatureC: 39.8, heartRate: 130, painScore: 2, mucous: "PALE" });
    const w = await db.weightRecord.findMany({ where: { petId: s.pet.id } });
    expect(w).toHaveLength(1);
    expect(w[0].weightKg).toBe(12.4);
    expect(w[0].date.getTime()).toBe(toDateOnly(NOW, TZ).getTime());
    await expect(addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "VITALS", temperatureC: 50, now: NOW })).rejects.toThrow(/Temperatura/);
    await expect(addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "VITALS", painScore: 5, now: NOW })).rejects.toThrow(/Dolor/);
    await expect(addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "VITALS", mucous: "AZUL", now: NOW })).rejects.toThrow(/mucosas/);
    await expect(addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "NOTE", now: NOW })).rejects.toThrow(/Escribí una nota/);
    await expect(addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "NOTE", text: "x", at: addDays(NOW, 1), now: NOW })).rejects.toThrow(/futura/);
    expect(await db.weightRecord.count({ where: { petId: s.pet.id } })).toBe(1);
  });

  it("el tablero marca fiebre con la última lectura y la última evolución", async () => {
    const s = await setup();
    const stay = await admit(s, { kennelId: s.k1.id, admittedAt: addDays(NOW, -2) });
    await addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "VITALS", temperatureC: 38.5, at: new Date(NOW.getTime() - 5 * H), now: NOW });
    await addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "VITALS", temperatureC: 40.1, now: NOW });
    const { cards } = await listBoard(db, s.clinic.id, NOW, TZ);
    const card = cards.find((c) => c.id === stay.id)!;
    expect(card.lastVitals?.temperatureC).toBe(40.1);
    expect(card.alerts.map((a) => a.kind)).toEqual(["FEVER"]);
    expect(card.dayNumber).toBe(3);
  });

  it("no se anota en una estadía cerrada ni de otra clínica", async () => {
    const s = await setup();
    const o = await setup();
    const stay = await admit(s);
    await expect(addStayEntry(db, { clinicId: o.clinic.id, stayId: stay.id, authorId: o.vet.id, kind: "NOTE", text: "hola", now: NOW })).rejects.toThrow(/no existe/);
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "ok", now: NOW });
    await expect(addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "NOTE", text: "tarde", now: NOW })).rejects.toThrow(/en curso/);
  });
});

describe("indicaciones y dosis", () => {
  async function withOrder(s: S, extra: { productId?: string | null } = {}) {
    const stay = await admit(s);
    const order = await addStayOrder(db, { clinicId: s.clinic.id, stayId: stay.id, drug: "Metronidazol", dose: "250 mg", route: "ORAL", everyHours: 8, startsAt: new Date(NOW.getTime() - 20 * H), createdById: s.vet.id, now: NOW, ...extra });
    return { stay, order };
  }

  it("detecta las dosis atrasadas, las de ahora y las próximas", async () => {
    const s = await setup();
    const { order } = await withOrder(s);
    // inicio hace 20 h cada 8 h → -20, -12, -4, +4, (+12 fuera de ventana de 6 h)
    const doses = await loadPendingDoses(db, s.clinic.id, NOW);
    const rel = doses.map((d) => [(d.scheduledFor - NOW.getTime()) / H, d.state]);
    expect(rel).toEqual([[-20, "OVERDUE"], [-12, "OVERDUE"], [-4, "OVERDUE"], [4, "UPCOMING"]]);
    expect(doses.every((d) => d.orderId === order.id)).toBe(true);
    const summary = await stayHomeSummary(db, s.clinic.id, NOW);
    expect(summary).toMatchObject({ hospitalized: 1, boarding: 0, overdueDoses: 3 });
  });

  it("al dar una dosis queda quién y cuándo, sale de pendientes y deja una nota de medicación", async () => {
    const s = await setup();
    const { stay, order } = await withOrder(s);
    const t = new Date(order.startsAt.getTime() + 16 * H);
    const adm = await resolveDose(db, { clinicId: s.clinic.id, stayId: stay.id, orderId: order.id, scheduledFor: t, actorId: s.vet.id, now: NOW });
    expect(adm.givenById).toBe(s.vet.id);
    expect(adm.givenAt?.getTime()).toBe(NOW.getTime());
    const doses = await loadPendingDoses(db, s.clinic.id, NOW);
    expect(doses.some((d) => d.scheduledFor === t.getTime())).toBe(false);
    const entry = await db.stayEntry.findFirst({ where: { stayId: stay.id, kind: "MEDICATION" } });
    expect(entry?.text).toMatch(/Metronidazol 250 mg/);
    await expect(resolveDose(db, { clinicId: s.clinic.id, stayId: stay.id, orderId: order.id, scheduledFor: t, actorId: s.vet.id, now: NOW })).rejects.toThrow(/ya está registrada/);
  });

  it("rechaza horarios que no son del cronograma o muy a futuro, y exige motivo para omitir", async () => {
    const s = await setup();
    const { stay, order } = await withOrder(s);
    const base = { clinicId: s.clinic.id, stayId: stay.id, orderId: order.id, actorId: s.vet.id, now: NOW };
    await expect(resolveDose(db, { ...base, scheduledFor: new Date(order.startsAt.getTime() + 5 * H) })).rejects.toThrow(/no corresponde/);
    await expect(resolveDose(db, { ...base, scheduledFor: new Date(order.startsAt.getTime() + 40 * H) })).rejects.toThrow(/falta mucho/);
    const t = new Date(order.startsAt.getTime() + 8 * H);
    await expect(resolveDose(db, { ...base, scheduledFor: t, skippedReason: " " })).rejects.toThrow(/por qué/);
    const adm = await resolveDose(db, { ...base, scheduledFor: t, skippedReason: "Vomitó, se repite luego" });
    expect(adm.givenAt).toBeNull();
    expect(adm.skippedReason).toBe("Vomitó, se repite luego");
  });

  it("dar una dosis puede sumar el producto vinculado a los cargos", async () => {
    const s = await setup();
    const { stay, order } = await withOrder(s, { productId: s.drug.id });
    const t = new Date(order.startsAt.getTime() + 16 * H);
    await resolveDose(db, { clinicId: s.clinic.id, stayId: stay.id, orderId: order.id, scheduledFor: t, actorId: s.vet.id, charge: true, maxDiscountPct: 0, now: NOW });
    const t2 = new Date(order.startsAt.getTime() + 8 * H);
    await resolveDose(db, { clinicId: s.clinic.id, stayId: stay.id, orderId: order.id, scheduledFor: t2, actorId: s.vet.id, charge: true, maxDiscountPct: 0, now: NOW });
    const sale = await db.sale.findFirstOrThrow({ where: { id: (await db.stay.findUniqueOrThrow({ where: { id: stay.id } })).saleId! }, include: { items: true } });
    expect(sale.items).toHaveLength(1);
    expect(sale.items[0].qtyMilli).toBe(2000);
    expect(sale.totalCents).toBe(5_000_00);
    expect(await stockOf(s.drug.id)).toBe(10_000); // el stock no se mueve hasta el alta
  });

  it("una indicación suspendida no genera pendientes y no se puede dar", async () => {
    const s = await setup();
    const { stay, order } = await withOrder(s);
    await stopStayOrder(db, s.clinic.id, order.id);
    expect(await loadPendingDoses(db, s.clinic.id, NOW)).toEqual([]);
    await expect(resolveDose(db, { clinicId: s.clinic.id, stayId: stay.id, orderId: order.id, scheduledFor: new Date(order.startsAt.getTime() + 16 * H), actorId: s.vet.id, now: NOW })).rejects.toThrow(/suspendida/);
  });

  it("valida la indicación y no cruza clínicas", async () => {
    const s = await setup();
    const o = await setup();
    const stay = await admit(s);
    const base = { clinicId: s.clinic.id, stayId: stay.id, drug: "X", dose: "1", route: "ORAL", everyHours: 8, now: NOW };
    await expect(addStayOrder(db, { ...base, everyHours: 0 })).rejects.toThrow(/frecuencia/);
    await expect(addStayOrder(db, { ...base, route: "NASAL" })).rejects.toThrow(/vía/);
    await expect(addStayOrder(db, { ...base, drug: "" })).rejects.toThrow(/fármaco/);
    await expect(addStayOrder(db, { ...base, clinicId: o.clinic.id })).rejects.toThrow(/no existe/);
    await expect(stopStayOrder(db, o.clinic.id, (await addStayOrder(db, base)).id)).rejects.toThrow(/no existe/);
  });
});

describe("cargos a la cuenta", () => {
  it("se acumulan en una venta abierta de origen STAY, sin mover stock ni aparecer en pendientes de cobro", async () => {
    const s = await setup();
    const stay = await admit(s);
    const c = { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0 };
    await addStayCharge(db, { ...c, productId: s.drug.id, qtyMilli: 2000 });
    await addStayCharge(db, { ...c, productId: s.consult.id, qtyMilli: 1000 });
    await addStayCharge(db, { ...c, productId: s.drug.id, qtyMilli: 1000 });
    const fresh = await db.stay.findUniqueOrThrow({ where: { id: stay.id } });
    const sale = await db.sale.findUniqueOrThrow({ where: { id: fresh.saleId! }, include: { items: true } });
    expect(sale).toMatchObject({ status: "OPEN", source: "STAY", ownerId: s.owner.id, petId: s.pet.id, totalCents: 3 * 2_500_00 + 8_000_00 });
    expect(sale.items.find((i) => i.productId === s.drug.id)?.qtyMilli).toBe(3000);
    expect(await stockOf(s.drug.id)).toBe(10_000);
    expect(await pendingSalesCount(db, s.clinic.id)).toBe(0);
    expect(await listPendingSales(db, s.clinic.id)).toHaveLength(0);
  });

  it("guardar sin renglones descarta la venta abierta", async () => {
    const s = await setup();
    const stay = await admit(s);
    const c = { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0 };
    await saveStayCharges(db, { ...c, lines: [{ productId: s.drug.id, qtyMilli: 1000 }] });
    const saleId = (await db.stay.findUniqueOrThrow({ where: { id: stay.id } })).saleId!;
    await saveStayCharges(db, { ...c, lines: [] });
    expect((await db.sale.findUniqueOrThrow({ where: { id: saleId } })).status).toBe("CANCELLED");
    expect((await db.stay.findUniqueOrThrow({ where: { id: stay.id } })).saleId).toBeNull();
  });

  it("no acepta productos de otra clínica", async () => {
    const s = await setup();
    const o = await setup();
    const stay = await admit(s);
    await expect(addStayCharge(db, { clinicId: s.clinic.id, stayId: stay.id, productId: o.drug.id, qtyMilli: 1000, actorId: s.vet.id, maxDiscountPct: 0 })).rejects.toThrow(/no existe/);
  });
});

describe("alta", () => {
  async function stayWithCharges(s: S, admittedAt: Date) {
    const stay = await admit(s, { admittedAt, now: admittedAt });
    await addStayCharge(db, { clinicId: s.clinic.id, stayId: stay.id, productId: s.drug.id, qtyMilli: 2000, actorId: s.vet.id, maxDiscountPct: 0 });
    return stay;
  }

  it("la vista previa suma cargos + tarifa por noches calendario (mínimo 1)", async () => {
    const s = await setup();
    const stay = await stayWithCharges(s, at("2027-03-08", "18:00"));
    const p = await dischargePreview(db, s.clinic.id, stay.id, at("2027-03-10", "10:00"));
    expect(p.nights).toBe(2);
    expect(p.rate?.totalCents).toBe(2 * 10_000_00);
    expect(p.chargesCents).toBe(5_000_00);
    expect(p.totalCents).toBe(25_000_00);
    expect((await dischargePreview(db, s.clinic.id, stay.id, at("2027-03-08", "20:00"))).nights).toBe(1);
  });

  it("completa la venta, descuenta stock, cobra parte y deja el resto a cuenta del cliente", async () => {
    const s = await setup();
    const stay = await stayWithCharges(s, at("2027-03-08", "18:00"));
    const res = await dischargeStay(db, {
      clinicId: s.clinic.id,
      stayId: stay.id,
      actorId: s.vet.id,
      maxDiscountPct: 0,
      diagnosis: "Gastroenteritis resuelta",
      treatment: "Metronidazol",
      evolution: "Buena",
      homeInstructions: "Dieta blanda",
      payments: [{ method: "CASH", amountCents: 10_000_00 }],
      dischargedAt: at("2027-03-10", "10:00"),
      now: NOW,
    });
    expect(res.preview.nights).toBe(2);
    const sale = await db.sale.findUniqueOrThrow({ where: { id: res.saleId! }, include: { items: true, payments: true } });
    expect(sale).toMatchObject({ status: "COMPLETED", source: "STAY", totalCents: 25_000_00, paidCents: 10_000_00, balanceCents: 15_000_00 });
    expect(sale.items.map((i) => i.description).sort()).toEqual(["Internación por día", "Suero 500 ml"]);
    expect(sale.payments.reduce((n, p) => n + p.amountCents, 0)).toBe(10_000_00);
    expect(await stockOf(s.drug.id)).toBe(8000);
    expect(await ownerBalance(db, s.clinic.id, s.owner.id)).toBe(15_000_00);
    const stayAfter = await db.stay.findUniqueOrThrow({ where: { id: stay.id } });
    expect(stayAfter).toMatchObject({ status: "DISCHARGED", chargedNights: 2, dischargedById: s.vet.id, saleId: sale.id });
    expect(stayAfter.dischargedAt?.getTime()).toBe(at("2027-03-10", "10:00").getTime());
    expect(await pendingSalesCount(db, s.clinic.id)).toBe(0);
  });

  it("deja todo a cuenta si no se cobra nada", async () => {
    const s = await setup();
    const stay = await stayWithCharges(s, at("2027-03-09", "09:00"));
    const res = await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "ok", now: NOW });
    const sale = await db.sale.findUniqueOrThrow({ where: { id: res.saleId! } });
    expect(sale.balanceCents).toBe(sale.totalCents);
    expect(await ownerBalance(db, s.clinic.id, s.owner.id)).toBe(sale.totalCents);
  });

  it("crea el evento en la historia clínica y, si hay control, el recordatorio", async () => {
    const s = await setup();
    const stay = await stayWithCharges(s, at("2027-03-08", "18:00"));
    const control = at("2027-03-17", "12:00");
    const res = await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "Pancreatitis", treatment: "Dieta", followUpDate: toDateOnly(control, TZ), now: NOW });
    const ev = await db.event.findUniqueOrThrow({ where: { id: res.stay.dischargeEventId! }, include: { eventType: true } });
    expect(ev.petId).toBe(s.pet.id);
    expect(ev.eventType).toMatchObject({ name: "Internación", category: "HOSPITALIZATION" });
    expect(ev.notes).toMatch(/Pancreatitis/);
    expect(ev.date.getTime()).toBe(toDateOnly(NOW, TZ).getTime());
    const rem = await db.reminder.findFirstOrThrow({ where: { petId: s.pet.id, sourceEventId: ev.id } });
    expect(rem).toMatchObject({ status: "PENDING", dueDate: toDateOnly(control, TZ) });
    // la venta queda vinculada a la atención
    expect((await db.sale.findUniqueOrThrow({ where: { id: res.saleId! } })).eventId).toBe(ev.id);
    // el tipo de evento se crea una sola vez
    const stay2 = await admit(s, { petId: s.pet2.id });
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay2.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "ok", now: NOW });
    expect(await db.eventType.count({ where: { clinicId: s.clinic.id, name: "Internación" } })).toBe(1);
  });

  it("la guardería crea el evento 'Guardería'", async () => {
    const s = await setup();
    const stay = await admit(s, { kind: "BOARDING", reason: null, admittedAt: at("2027-03-05", "10:00") });
    const res = await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.admin.id, maxDiscountPct: 0, now: NOW });
    expect(res.preview.nights).toBe(5);
    const ev = await db.event.findUniqueOrThrow({ where: { id: res.stay.dischargeEventId! }, include: { eventType: true } });
    expect(ev.eventType.name).toBe("Guardería");
    expect(res.preview.totalCents).toBe(5 * 10_000_00);
  });

  it("sin cargos ni tarifa no hay venta; con pagos y sin cargos, falla", async () => {
    const s = await setup();
    const stay = await admit(s, { dailyRateProductId: null });
    await expect(dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "ok", payments: [{ method: "CASH", amountCents: 100 }], now: NOW })).rejects.toThrow(/nada para cobrar/);
    expect((await db.stay.findUniqueOrThrow({ where: { id: stay.id } })).status).toBe("ACTIVE"); // la transacción se revirtió
    const res = await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "ok", now: NOW });
    expect(res.saleId).toBeNull();
    expect(await db.sale.count({ where: { clinicId: s.clinic.id } })).toBe(0);
  });

  it("un alta a la misma hora (al minuto) del ingreso no queda antes del ingreso", async () => {
    const s = await setup();
    const admittedAt = new Date(at("2027-03-10", "11:00").getTime() + 40_000);
    const stay = await admitStay(db, { clinicId: s.clinic.id, petId: s.pet.id, kind: "BOARDING", admittedAt, createdById: s.vet.id, now: admittedAt });
    const out = await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, dischargedAt: at("2027-03-10", "11:00"), now: NOW });
    expect(out.stay.dischargedAt?.getTime()).toBe(admittedAt.getTime());
  });

  it("valida el informe, no da el alta dos veces y se revierte entero si el cobro es inválido", async () => {
    const s = await setup();
    const stay = await stayWithCharges(s, at("2027-03-09", "09:00"));
    const base = { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, now: NOW };
    await expect(dischargeStay(db, base)).rejects.toThrow(/al menos el diagnóstico/);
    await expect(dischargeStay(db, { ...base, diagnosis: "x", payments: [{ method: "CASH", amountCents: 999_999_00 }] })).rejects.toThrow(/supera el total/);
    await expect(dischargeStay(db, { ...base, diagnosis: "x", dischargedAt: at("2027-03-01", "09:00") })).rejects.toThrow(/anterior al ingreso/);
    await expect(dischargeStay(db, { ...base, diagnosis: "x", followUpDate: toDateOnly(at("2027-03-01", "12:00"), TZ) })).rejects.toThrow(/control/);
    // nada de lo anterior dejó la estadía a medias
    const mid = await db.stay.findUniqueOrThrow({ where: { id: stay.id } });
    expect(mid.status).toBe("ACTIVE");
    expect(await db.event.count({ where: { petId: s.pet.id } })).toBe(0);
    expect(await stockOf(s.drug.id)).toBe(10_000);
    await dischargeStay(db, { ...base, diagnosis: "x" });
    await expect(dischargeStay(db, { ...base, diagnosis: "x" })).rejects.toThrow(/en curso/);
  });

  it("suspende las indicaciones y no se puede dar el alta en otra clínica", async () => {
    const s = await setup();
    const o = await setup();
    const stay = await admit(s);
    await addStayOrder(db, { clinicId: s.clinic.id, stayId: stay.id, drug: "X", dose: "1", route: "ORAL", everyHours: 12, now: NOW });
    await expect(dischargeStay(db, { clinicId: o.clinic.id, stayId: stay.id, actorId: o.vet.id, maxDiscountPct: 0, diagnosis: "x", now: NOW })).rejects.toThrow(/no existe/);
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "x", now: NOW });
    expect(await db.stayOrder.count({ where: { stayId: stay.id, active: true } })).toBe(0);
  });
});

describe("cancelar", () => {
  it("descarta la venta abierta sin mover stock y libera la jaula", async () => {
    const s = await setup();
    const stay = await admit(s, { kennelId: s.k1.id });
    await addStayCharge(db, { clinicId: s.clinic.id, stayId: stay.id, productId: s.drug.id, qtyMilli: 3000, actorId: s.vet.id, maxDiscountPct: 0 });
    const saleId = (await db.stay.findUniqueOrThrow({ where: { id: stay.id } })).saleId!;
    const cancelled = await cancelStay(db, { clinicId: s.clinic.id, stayId: stay.id, reason: "Cargada por error" });
    expect(cancelled).toMatchObject({ status: "CANCELLED", cancelReason: "Cargada por error" });
    expect((await db.sale.findUniqueOrThrow({ where: { id: saleId } })).status).toBe("CANCELLED");
    expect(await stockOf(s.drug.id)).toBe(10_000);
    expect(await db.stockMovement.count({ where: { saleId } })).toBe(0);
    expect(await db.payment.count({ where: { saleId } })).toBe(0);
    expect(await activeStayCount(db, s.clinic.id)).toBe(0);
    await expect(admit(s, { petId: s.pet2.id, kennelId: s.k1.id })).resolves.toBeTruthy();
    await expect(cancelStay(db, { clinicId: s.clinic.id, stayId: stay.id })).rejects.toThrow(/en curso o reservada/);
  });

  it("se puede cancelar una reserva, pero no desde otra clínica", async () => {
    const s = await setup();
    const o = await setup();
    const r = await admit(s, { kind: "BOARDING", reason: null, reserve: true, admittedAt: addDays(NOW, 4) });
    await expect(cancelStay(db, { clinicId: o.clinic.id, stayId: r.id })).rejects.toThrow(/no existe/);
    await expect(cancelStay(db, { clinicId: s.clinic.id, stayId: r.id })).resolves.toMatchObject({ status: "CANCELLED" });
  });
});

describe("consultas y aislamiento entre clínicas", () => {
  it("el tablero, el detalle, el historial y el calendario solo muestran lo de la clínica", async () => {
    const s = await setup();
    const o = await setup();
    const a = await admit(s, { kennelId: s.k1.id });
    await admit(o, { kennelId: o.k1.id });
    expect((await listBoard(db, s.clinic.id, NOW, TZ)).cards.map((c) => c.id)).toEqual([a.id]);
    expect(await getStayDetail(db, o.clinic.id, a.id)).toBeNull();
    expect(await getStayDetail(db, s.clinic.id, a.id)).toMatchObject({ id: a.id });
    expect(await activeStayCount(db, s.clinic.id)).toBe(1);
    expect(await petCurrentStay(db, o.clinic.id, s.pet.id)).toBeNull();
    expect(await petCurrentStay(db, s.clinic.id, s.pet.id)).toMatchObject({ id: a.id });
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: a.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "x", now: NOW });
    expect((await listStayHistory(db, s.clinic.id)).map((x) => x.id)).toEqual([a.id]);
    expect(await listStayHistory(db, o.clinic.id)).toHaveLength(0);
    expect(await listStayHistory(db, s.clinic.id, { kind: "BOARDING" })).toHaveLength(0);
    expect(await listStayHistory(db, s.clinic.id, { q: "firu" })).toHaveLength(1);
    const cal = await stayCalendar(db, o.clinic.id, toDateOnly(NOW, TZ), 14, TZ);
    expect(cal.flatMap((r) => r.bars).map((b) => b.petName)).toEqual(["Firulais"]);
    expect((await stayCalendar(db, s.clinic.id, toDateOnly(NOW, TZ), 14, TZ)).flatMap((r) => r.bars)).toHaveLength(0);
  });

  it("el calendario ubica las reservas y las estadías por jaula y día", async () => {
    const s = await setup();
    const from = toDateOnly(NOW, TZ);
    await admit(s, { kind: "BOARDING", reason: null, reserve: true, kennelId: s.k2.id, admittedAt: addDays(NOW, 3), expectedDischargeAt: addDays(NOW, 6) });
    await admit(s, { petId: s.pet2.id, kennelId: s.k1.id });
    const rows = await stayCalendar(db, s.clinic.id, from, 14, TZ);
    const r2 = rows.find((r) => r.kennelId === s.k2.id)!;
    expect(r2.bars).toEqual([expect.objectContaining({ petName: "Firulais", status: "RESERVED", from: 3, to: 6, openEnded: false })]);
    const r1 = rows.find((r) => r.kennelId === s.k1.id)!;
    expect(r1.bars[0]).toMatchObject({ petName: "Michi", status: "ACTIVE", from: 0, to: 13, openEnded: true });
  });
});

describe("portal del dueño e informe", () => {
  it("el dueño ve solo estadías de sus mascotas, sin jaula y solo las anotaciones visibles", async () => {
    const s = await setup();
    const stranger = await db.owner.create({ data: { clinicId: s.clinic.id, firstName: "Otro", lastName: "Dueño" } });
    const stay = await admit(s, { kennelId: s.k1.id });
    await addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "NOTE", text: "Interno: sospecha X", now: NOW });
    await addStayEntry(db, { clinicId: s.clinic.id, stayId: stay.id, authorId: s.vet.id, kind: "NOTE", text: "Comió con ganas", visibleToOwner: true, now: NOW });
    const mine = await getOwnerStay(db, s.clinic.id, s.owner.id, stay.id);
    expect(mine?.entries.map((e) => e.text)).toEqual(["Comió con ganas"]);
    expect(JSON.stringify(mine)).not.toMatch(/Box 1|kennel|Interno/);
    expect(await getOwnerStay(db, s.clinic.id, stranger.id, stay.id)).toBeNull();
    expect(await getOwnerStay(db, (await setup()).clinic.id, s.owner.id, stay.id)).toBeNull();
    expect((await listOwnerStays(db, s.clinic.id, s.owner.id)).map((x) => x.id)).toEqual([stay.id]);
    expect(await listOwnerStays(db, s.clinic.id, stranger.id)).toHaveLength(0);
  });

  it("el informe de alta existe solo con alta y respeta el vínculo con el dueño", async () => {
    const s = await setup();
    const stranger = await db.owner.create({ data: { clinicId: s.clinic.id, firstName: "Otro", lastName: "Dueño" } });
    const stay = await admit(s);
    await expect(getStayReport(db, { clinicId: s.clinic.id }, stay.id)).rejects.toThrow(/no existe/);
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "Resuelto", now: NOW });
    expect((await getStayReport(db, { clinicId: s.clinic.id }, stay.id)).dischargeDiagnosis).toBe("Resuelto");
    expect((await getStayReport(db, { clinicId: s.clinic.id, ownerId: s.owner.id }, stay.id)).id).toBe(stay.id);
    await expect(getStayReport(db, { clinicId: s.clinic.id, ownerId: stranger.id }, stay.id)).rejects.toThrow(/no existe/);
    await expect(getStayReport(db, { clinicId: (await setup()).clinic.id }, stay.id)).rejects.toThrow(/no existe/);
  });

  it("enviar por email registra la notificación con el link al portal", async () => {
    const s = await setup();
    const stay = await admit(s);
    const sent: { to: string; subject?: string; body: string }[] = [];
    const channel = { name: "EMAIL" as const, send: async (to: string, m: { subject?: string; body: string }) => (sent.push({ to, ...m }), { ok: true }) };
    await expect(sendStayReport(db, channel, { clinicId: s.clinic.id, stayId: stay.id })).rejects.toThrow(/alta/);
    await dischargeStay(db, { clinicId: s.clinic.id, stayId: stay.id, actorId: s.vet.id, maxDiscountPct: 0, diagnosis: "ok", now: NOW });
    await expect(sendStayReport(db, channel, { clinicId: s.clinic.id, stayId: stay.id })).rejects.toThrow(/email/);
    await db.owner.update({ where: { id: s.owner.id }, data: { email: "ana@test.vet" } });
    const res = await sendStayReport(db, channel, { clinicId: s.clinic.id, stayId: stay.id, baseUrl: "https://huella.test/" });
    expect(res.to).toBe("ana@test.vet");
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toContain(`https://huella.test/c/${s.clinic.slug}/portal/estadias/${stay.id}`);
    const n = await db.notification.findFirstOrThrow({ where: { stayId: stay.id } });
    expect(n).toMatchObject({ status: "SENT", channel: "EMAIL", ownerId: s.owner.id });
    await expect(sendStayReport(db, channel, { clinicId: (await setup()).clinic.id, stayId: stay.id })).rejects.toThrow(/no existe/);
    const failing = { name: "EMAIL" as const, send: async () => ({ ok: false }) };
    await expect(sendStayReport(db, failing, { clinicId: s.clinic.id, stayId: stay.id })).rejects.toThrow(/No pudimos/);
    expect(await db.notification.count({ where: { stayId: stay.id, status: "FAILED" } })).toBe(1);
  });
});

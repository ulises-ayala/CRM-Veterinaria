import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  createPayment,
  deletePayment,
  financeSummary,
  listPayments,
  ownerPaymentsTotal,
  petPaymentsSummary,
  resolvePaidAt,
  updatePayment,
} from "./payments";
import { DomainError } from "./events";
import { createTestDb, seedClinic } from "./test-utils";
import { localToInstant, parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const TZ = "America/Argentina/Buenos_Aires";
const at = (date: string, time = "12:00") => localToInstant(date, time, TZ)!;
const d = (s: string) => parseDateInput(s)!;
const base = { category: "CONSULTATION", method: "CASH" } as const;

describe("createPayment", () => {
  it("crea un cobro válido y asigna el dueño principal de la mascota", async () => {
    const { clinic, pet, owner } = await seedClinic(db);
    const p = await createPayment(db, { clinicId: clinic.id, amountCents: 2_500_000, ...base, paidAt: new Date(), petId: pet.id });
    expect(p.amountCents).toBe(2_500_000);
    expect(p.ownerId).toBe(owner.id);
    expect(p.petId).toBe(pet.id);
  });

  it("rechaza montos <= 0, no enteros o enormes", async () => {
    const { clinic } = await seedClinic(db);
    for (const amountCents of [0, -100, 10.5, Number.NaN, 1e15]) {
      await expect(createPayment(db, { clinicId: clinic.id, amountCents, ...base, paidAt: new Date() })).rejects.toBeInstanceOf(DomainError);
    }
  });

  it("rechaza categoría o medio inválidos", async () => {
    const { clinic } = await seedClinic(db);
    await expect(createPayment(db, { clinicId: clinic.id, amountCents: 100, category: "XX", method: "CASH", paidAt: new Date() })).rejects.toThrow(/categoría/);
    await expect(createPayment(db, { clinicId: clinic.id, amountCents: 100, category: "PETSHOP", method: "BITCOIN", paidAt: new Date() })).rejects.toThrow(/medio de pago/);
  });

  it("rechaza fechas futuras", async () => {
    const { clinic } = await seedClinic(db);
    const future = new Date(Date.now() + 3 * 86_400_000);
    await expect(createPayment(db, { clinicId: clinic.id, amountCents: 100, ...base, paidAt: future })).rejects.toThrow(/futura/);
  });

  it("dueño y mascota tienen que ser de la clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await expect(createPayment(db, { clinicId: a.clinic.id, amountCents: 100, ...base, paidAt: new Date(), ownerId: b.owner.id })).rejects.toThrow(/dueño no existe/);
    await expect(createPayment(db, { clinicId: a.clinic.id, amountCents: 100, ...base, paidAt: new Date(), petId: b.pet.id })).rejects.toThrow(/mascota no existe/);
  });

  it("la mascota tiene que ser del dueño cuando vienen los dos", async () => {
    const a = await seedClinic(db);
    const other = await db.owner.create({ data: { clinicId: a.clinic.id, firstName: "Otro", lastName: "Dueño" } });
    await expect(createPayment(db, { clinicId: a.clinic.id, amountCents: 100, ...base, paidAt: new Date(), ownerId: other.id, petId: a.pet.id })).rejects.toThrow(/no pertenece/);
    const ok = await createPayment(db, { clinicId: a.clinic.id, amountCents: 100, ...base, paidAt: new Date(), ownerId: a.owner.id, petId: a.pet.id });
    expect(ok.ownerId).toBe(a.owner.id);
  });

  it("permite ventas de mostrador sin dueño ni mascota", async () => {
    const { clinic } = await seedClinic(db);
    const p = await createPayment(db, { clinicId: clinic.id, amountCents: 800_000, category: "PETSHOP", method: "DEBIT", paidAt: new Date(), description: "  Alimento 3 kg " });
    expect(p.ownerId).toBeNull();
    expect(p.description).toBe("Alimento 3 kg");
  });
});

describe("updatePayment / deletePayment", () => {
  it("edita y borra solo dentro de la clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const p = await createPayment(db, { clinicId: a.clinic.id, amountCents: 100_000, ...base, paidAt: new Date() });
    const upd = await updatePayment(db, p.id, { clinicId: a.clinic.id, amountCents: 150_000, category: "PETSHOP", method: "TRANSFER", paidAt: p.paidAt });
    expect(upd.amountCents).toBe(150_000);
    expect(upd.category).toBe("PETSHOP");
    await expect(updatePayment(db, p.id, { clinicId: b.clinic.id, amountCents: 1, ...base, paidAt: new Date() })).rejects.toThrow(/no existe/);
    await expect(deletePayment(db, b.clinic.id, p.id)).rejects.toThrow(/no existe/);
    await deletePayment(db, a.clinic.id, p.id);
    expect(await db.payment.count({ where: { id: p.id } })).toBe(0);
  });

  it("borrar la mascota o el dueño conserva el cobro (SetNull)", async () => {
    const { clinic, pet, owner } = await seedClinic(db);
    const p = await createPayment(db, { clinicId: clinic.id, amountCents: 100_000, ...base, paidAt: new Date(), petId: pet.id });
    await db.pet.delete({ where: { id: pet.id } });
    await db.owner.delete({ where: { id: owner.id } });
    const after = await db.payment.findUniqueOrThrow({ where: { id: p.id } });
    expect(after.petId).toBeNull();
    expect(after.ownerId).toBeNull();
  });
});

describe("resolvePaidAt", () => {
  const now = new Date("2026-12-04T15:00:00Z"); // 12:00 en Buenos Aires
  it("hoy usa la hora actual", () => {
    expect(resolvePaidAt("2026-12-04", TZ, { now })).toEqual(now);
  });
  it("otro día usa el mediodía local", () => {
    expect(resolvePaidAt("2026-12-01", TZ, { now })?.toISOString()).toBe("2026-12-01T15:00:00.000Z");
  });
  it("en una edición sin cambiar el día conserva la hora original", () => {
    const existing = new Date("2026-12-01T21:41:00Z");
    expect(resolvePaidAt("2026-12-01", TZ, { now, existing })).toEqual(existing);
  });
  it("devuelve null con fecha inválida", () => {
    expect(resolvePaidAt("2026-13-45", TZ, { now })).toBeNull();
  });
});

describe("listPayments", () => {
  it("filtra por período, categoría, medio y texto, y suma el total", async () => {
    const { clinic, pet, owner } = await seedClinic(db);
    const mk = (date: string, amountCents: number, category: string, method: string, extra: object = {}) =>
      createPayment(db, { clinicId: clinic.id, amountCents, category, method, paidAt: at(date), ...extra });
    await mk("2026-11-10", 1_000_00, "CONSULTATION", "CASH", { petId: pet.id });
    await mk("2026-11-11", 2_000_00, "PETSHOP", "DEBIT", { description: "Alimento Pro Plan" });
    await mk("2026-11-12", 3_000_00, "SURGERY", "TRANSFER", { ownerId: owner.id });
    await mk("2026-10-01", 9_000_00, "CONSULTATION", "CASH");

    const all = await listPayments(db, clinic.id, { range: { from: d("2026-11-01"), to: d("2026-11-30") }, timeZone: TZ });
    expect(all.count).toBe(3);
    expect(all.totalCents).toBe(6_000_00);
    expect(all.items.map((p) => p.category)).toEqual(["SURGERY", "PETSHOP", "CONSULTATION"]); // más recientes primero

    expect((await listPayments(db, clinic.id, { category: "PETSHOP" })).count).toBe(1);
    expect((await listPayments(db, clinic.id, { method: "CASH" })).totalCents).toBe(10_000_00);
    expect((await listPayments(db, clinic.id, { q: "firulais" })).count).toBe(1); // por mascota
    expect((await listPayments(db, clinic.id, { q: "ana test" })).count).toBe(2); // por dueño (explícito y vía mascota)
    expect((await listPayments(db, clinic.id, { q: "pro plan" })).count).toBe(1); // por descripción
    const capped = await listPayments(db, clinic.id, { limit: 2 });
    expect(capped.items).toHaveLength(2);
    expect(capped.truncated).toBe(true);
    expect(capped.count).toBe(4);
  });

  it("incluye los cobros del último día del rango (borde 23:59 local)", async () => {
    const { clinic } = await seedClinic(db);
    await createPayment(db, { clinicId: clinic.id, amountCents: 100, ...base, paidAt: at("2026-11-30", "23:59") });
    await createPayment(db, { clinicId: clinic.id, amountCents: 100, ...base, paidAt: at("2026-12-01", "00:01") });
    const r = await listPayments(db, clinic.id, { range: { from: d("2026-11-30"), to: d("2026-11-30") }, timeZone: TZ });
    expect(r.count).toBe(1);
  });

  it("no mezcla clínicas", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await createPayment(db, { clinicId: a.clinic.id, amountCents: 100, ...base, paidAt: new Date() });
    expect((await listPayments(db, b.clinic.id)).count).toBe(0);
  });
});

describe("financeSummary", () => {
  async function fixture() {
    const { clinic, owner, pet } = await seedClinic(db);
    const other = await db.owner.create({ data: { clinicId: clinic.id, firstName: "Beto", lastName: "Gómez" } });
    const mk = (date: string, amountCents: number, category: string, method: string, ownerId: string | null = null) =>
      createPayment(db, { clinicId: clinic.id, amountCents, category, method, paidAt: at(date), ownerId });
    // período anterior (noviembre 1-4)
    await mk("2026-11-02", 1_000_00, "CONSULTATION", "CASH");
    await mk("2026-11-03", 1_000_00, "PETSHOP", "CASH");
    // período actual (diciembre 1-4)
    await mk("2026-12-01", 2_000_00, "CONSULTATION", "CASH", owner.id);
    await mk("2026-12-01", 1_000_00, "PETSHOP", "DEBIT");
    await mk("2026-12-03", 5_000_00, "SURGERY", "TRANSFER", other.id);
    await mk("2026-12-04", 2_000_00, "CONSULTATION", "CASH", owner.id);
    return { clinic, owner, other, pet };
  }
  const range = { from: d("2026-12-01"), to: d("2026-12-04") };

  it("totales, ticket promedio y comparación contra el mismo tramo del mes anterior", async () => {
    const { clinic } = await fixture();
    const s = await financeSummary(db, clinic.id, { range, timeZone: TZ });
    expect(s.totalCents).toBe(10_000_00);
    expect(s.count).toBe(4);
    expect(s.averageCents).toBe(2_500_00);
    expect(s.previousTotalCents).toBe(2_000_00);
    expect(s.changePct).toBe(400);
    expect(s.countChangePct).toBe(100);
    expect(s.averageChangePct).toBe(150);
  });

  it("changePct es null cuando el período anterior no tiene cobros", async () => {
    const { clinic } = await seedClinic(db);
    await createPayment(db, { clinicId: clinic.id, amountCents: 100, ...base, paidAt: at("2026-12-02") });
    const s = await financeSummary(db, clinic.id, { range, timeZone: TZ });
    expect(s.changePct).toBeNull();
  });

  it("desglose por categoría y medio, ordenado y con participación que suma 1", async () => {
    const { clinic } = await fixture();
    const s = await financeSummary(db, clinic.id, { range, timeZone: TZ });
    expect(s.byCategory.map((r) => [r.key, r.amountCents, r.count])).toEqual([
      ["SURGERY", 5_000_00, 1],
      ["CONSULTATION", 4_000_00, 2],
      ["PETSHOP", 1_000_00, 1],
    ]);
    expect(s.byCategory[0].share).toBeCloseTo(0.5);
    expect(s.byCategory.reduce((n, r) => n + r.share, 0)).toBeCloseTo(1);
    expect(s.byMethod.map((r) => r.key)).toEqual(["TRANSFER", "CASH", "DEBIT"]);
    expect(s.byMethod[1].label).toBe("Efectivo");
  });

  it("serie diaria con ceros en los días sin cobros", async () => {
    const { clinic } = await fixture();
    const s = await financeSummary(db, clinic.id, { range, timeZone: TZ });
    expect(s.granularity).toBe("day");
    expect(s.series.map((p) => [p.key, p.amountCents])).toEqual([
      ["2026-12-01", 3_000_00],
      ["2026-12-02", 0],
      ["2026-12-03", 5_000_00],
      ["2026-12-04", 2_000_00],
    ]);
    expect(s.series.reduce((n, p) => n + p.amountCents, 0)).toBe(s.totalCents);
  });

  it("serie semanal en rangos largos: suma igual al total", async () => {
    const { clinic } = await fixture();
    const s = await financeSummary(db, clinic.id, { range: { from: d("2026-09-01"), to: d("2026-12-04") }, timeZone: TZ });
    expect(s.granularity).toBe("week");
    expect(s.series.reduce((n, p) => n + p.amountCents, 0)).toBe(s.totalCents);
    expect(s.totalCents).toBe(12_000_00);
  });

  it("mejores clientes y ventas sin dueño", async () => {
    const { clinic, owner, other } = await fixture();
    const s = await financeSummary(db, clinic.id, { range, timeZone: TZ });
    expect(s.topClients).toEqual([
      { ownerId: other.id, name: "Beto Gómez", amountCents: 5_000_00, count: 1 },
      { ownerId: owner.id, name: "Ana Test", amountCents: 4_000_00, count: 2 },
    ]);
    expect(s.anonymousCents).toBe(1_000_00);
  });

  it("un período vacío devuelve ceros y no revienta", async () => {
    const { clinic } = await seedClinic(db);
    const s = await financeSummary(db, clinic.id, { range, timeZone: TZ });
    expect(s).toMatchObject({ totalCents: 0, count: 0, averageCents: 0, changePct: null, byCategory: [], topClients: [] });
    expect(s.series).toHaveLength(4);
  });

  it("aísla por clínica", async () => {
    const a = await fixture();
    const b = await seedClinic(db);
    const s = await financeSummary(db, b.clinic.id, { range, timeZone: TZ });
    expect(s.totalCents).toBe(0);
    expect(a.clinic.id).not.toBe(b.clinic.id);
  });
});

describe("totales por mascota y dueño", () => {
  it("suma los cobros asociados", async () => {
    const { clinic, pet, owner } = await seedClinic(db);
    await createPayment(db, { clinicId: clinic.id, amountCents: 100_00, ...base, paidAt: new Date(), petId: pet.id });
    await createPayment(db, { clinicId: clinic.id, amountCents: 50_00, ...base, paidAt: new Date(), ownerId: owner.id });
    const p = await petPaymentsSummary(db, clinic.id, pet.id);
    expect(p).toMatchObject({ totalCents: 100_00, count: 1 });
    expect(await ownerPaymentsTotal(db, clinic.id, owner.id)).toEqual({ totalCents: 150_00, count: 2 });
  });
});

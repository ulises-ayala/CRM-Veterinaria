import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { indicators, loadSaleLines, primaryOwnerOf, rangeInstants } from "./stats";
import { createTestDb, seedAnalytics, seedClinic } from "./test-utils";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const d = (s: string) => parseDateInput(s)!;
const JUNE = { from: d("2026-06-01"), to: d("2026-06-15") };

async function run(f: Awaited<ReturnType<typeof seedAnalytics>>, includeSales = true) {
  return indicators(db, f.clinic.id, { range: JUNE, timeZone: f.tz, today: f.today, clinicName: f.clinic.name, includeSales });
}

describe("indicators · clientes y pacientes", () => {
  it("cuenta clientes con mascota viva, pacientes por especie y por zona", async () => {
    const f = await seedAnalytics(db);
    const { people } = await run(f);
    expect(people.activeClients).toBe(4); // Ana, Beto, Carla y Elías (Dora solo tiene una mascota fallecida)
    expect(people.patientsAlive).toBe(4);
    expect(people.bySpecies.map((s) => [s.key, s.count])).toEqual([["DOG", 2], ["CAT", 1], ["RABBIT", 1]]);
    // "Sin dato" siempre al final, sin competir por el top
    expect(people.byZone.map((z) => z.label)).toEqual(["Haedo", "Morón", "Ramos Mejía", "Sin dato"]);
    expect(people.zoneTotal).toBe(4);
  });

  it("agrupa en 'Otros' lo que pasa del top de zonas", async () => {
    const f = await seedAnalytics(db);
    for (const [i, zone] of ["Z1", "Z2", "Z3", "Z4", "Z5", "Z6", "Z7", "Z8"].entries()) {
      const o = await db.owner.create({ data: { clinicId: f.clinic.id, firstName: `O${i}`, lastName: "Z", locality: zone } });
      await db.pet.create({ data: { clinicId: f.clinic.id, name: `P${i}`, species: "DOG", sex: "MALE", owners: { create: { ownerId: o.id, isPrimary: true } } } });
    }
    const { people } = await run(f);
    expect(people.byZone).toHaveLength(9); // 7 zonas + Otros + Sin dato
    expect(people.byZone.at(-2)).toMatchObject({ label: "Otros" });
    expect(people.byZone.at(-1)).toMatchObject({ label: "Sin dato" });
    expect(people.byZone.reduce((n, z) => n + z.value, 0)).toBe(people.patientsAlive);
  });

  it("compara altas con el período anterior y arma la evolución de 12 meses", async () => {
    const f = await seedAnalytics(db);
    const { people } = await run(f);
    expect(people.newClients).toEqual({ cur: 2, prev: 1 }); // Carla y Nuevo en junio; Beto en mayo
    expect(people.evolution).toHaveLength(12);
    expect(people.evolution[0].key).toBe("2025-07");
    expect(people.evolution[11].key).toBe("2026-06");
    const by = Object.fromEntries(people.evolution.map((e) => [e.key, e]));
    expect(by["2026-06"]).toMatchObject({ newClients: 2, visits: 2 });
    expect(by["2026-05"]).toMatchObject({ newClients: 1, visits: 1 });
    expect(by["2026-04"].visits).toBe(1);
    expect(by["2025-11"].visits).toBe(1);
  });
});

describe("indicators · visitas, turnos y vacunas", () => {
  it("cuenta atenciones por categoría y los estados de los turnos", async () => {
    const f = await seedAnalytics(db);
    const { visits } = await run(f);
    expect(visits.total).toEqual({ cur: 2, prev: 0 });
    expect(Object.fromEntries(visits.byCategory.map((c) => [c.key, c.count]))).toEqual({ CONSULT: 1, VACCINE: 1 });
    expect(visits.appointments).toEqual({ total: 4, done: 2, noShow: 1, cancelled: 1, prevTotal: 2 });
  });

  it("vacunas aplicadas y vencidos hoy (sin fallecidos, cancelados ni futuros) con ranking y contacto", async () => {
    const f = await seedAnalytics(db);
    const { health } = await run(f);
    expect(health.vaccines).toEqual({ cur: 1, prev: 0 });
    expect(health.deworming).toEqual({ cur: 0, prev: 0 });
    expect(health.overdue).toMatchObject({ total: 2, vaccines: 1, deworming: 1 });
    expect(health.overdue.byType.map((t) => t.label).sort()).toEqual(["Antirrábica", "Desparasitación interna"]);
    const [first, second] = health.overdue.longest;
    expect(first).toMatchObject({ petName: "Misu", days: 106, ownerName: "Beto Gómez", phone: "+54 9 11 5555-0002" });
    expect(first.waHref).toContain("https://wa.me/549");
    expect(second).toMatchObject({ petName: "Firulais", days: 45 });
  });
});

describe("indicators · ventas", () => {
  it("ingresos, tickets, promedio y comparación con el período anterior", async () => {
    const f = await seedAnalytics(db);
    const { sales } = await run(f);
    expect(sales).not.toBeNull();
    expect(sales!.revenue).toEqual({ cur: 9_000_000, prev: 3_000_000 });
    expect(sales!.tickets).toEqual({ cur: 2, prev: 1 });
    expect(sales!.average).toEqual({ cur: 4_500_000, prev: 3_000_000 });
  });

  it("más vendidos por ingresos y por cantidad, y ventas por rubro", async () => {
    const f = await seedAnalytics(db);
    const { sales } = await run(f);
    expect(sales!.topByRevenue.map((p) => [p.name, p.revenueCents])).toEqual([["Alimento 3 kg", 6_000_000], ["Consulta", 3_000_000]]);
    expect(sales!.topByQty[0]).toMatchObject({ name: "Alimento 3 kg", qtyMilli: 3000 });
    expect(sales!.byRubro).toEqual([{ label: "Alimentos", value: 6_000_000 }, { label: "Sin rubro", value: 3_000_000 }]);
  });

  it("sin permiso de finanzas no calcula ventas", async () => {
    const f = await seedAnalytics(db);
    expect((await run(f, false)).sales).toBeNull();
  });

  it("no cuenta las ventas anuladas", async () => {
    const f = await seedAnalytics(db);
    const sale = await db.sale.findFirstOrThrow({ where: { clinicId: f.clinic.id, number: 2 } });
    await db.sale.update({ where: { id: sale.id }, data: { status: "VOIDED" } });
    const { sales } = await run(f);
    expect(sales!.tickets.cur + sales!.tickets.prev + (await db.sale.count({ where: { clinicId: f.clinic.id, status: "VOIDED" } }))).toBeGreaterThan(0);
    const lines = await loadSaleLines(db, f.clinic.id, JUNE, f.tz);
    expect(lines.every((l) => l.saleId !== sale.id)).toBe(true);
  });
});

describe("indicators · multi-clínica", () => {
  it("no mezcla datos de otra clínica", async () => {
    const f = await seedAnalytics(db);
    const other = await seedClinic(db);
    await db.event.create({ data: { clinicId: other.clinic.id, petId: other.pet.id, eventTypeId: other.vaccine.id, date: d("2026-06-10") } });
    await db.reminder.create({ data: { clinicId: other.clinic.id, petId: other.pet.id, eventTypeId: other.vaccine.id, title: "Antirrábica", dueDate: d("2026-01-01") } });
    const { visits, health, people } = await run(f);
    expect(visits.total.cur).toBe(2);
    expect(health.overdue.total).toBe(2);
    expect(people.patientsAlive).toBe(4);
  });
});

describe("loadSaleLines", () => {
  it("trae dimensiones por renglón: rubro, vendedor, medio de pago, especie y zona", async () => {
    const f = await seedAnalytics(db);
    const lines = await loadSaleLines(db, f.clinic.id, JUNE, f.tz);
    expect(lines).toHaveLength(3);
    const first = lines.filter((l) => l.productName === "Alimento 3 kg").find((l) => l.qtyMilli === 2000)!;
    expect(first).toMatchObject({ month: "2026-06", rubro: "Alimentos", seller: "Dra. Admin", method: "Mixto", species: "Perro", zone: "Ramos Mejía", kind: "PRODUCT", netCents: 4_000_000, costCents: 2_400_000 });
    const mostrador = lines.find((l) => l.seller === "Dr. Vet")!;
    expect(mostrador).toMatchObject({ method: "Efectivo", species: "Sin dato", zone: "Sin dato" });
    const svc = lines.find((l) => l.kind === "SERVICE")!;
    expect(svc).toMatchObject({ rubro: "Sin rubro", costCents: 0 });
  });

  it("prorratea el descuento global entre los renglones", async () => {
    const f = await seedAnalytics(db);
    const { completeSale } = await import("./sales");
    await completeSale(db, {
      clinicId: f.clinic.id,
      lines: [{ productId: f.food.id, qtyMilli: 1000 }, { productId: f.consultSvc.id, qtyMilli: 1000 }],
      discount: { mode: "PCT", value: 10 },
      payments: [{ method: "CASH", amountCents: 45_000_00 }],
      maxDiscountPct: 100,
      at: new Date(Date.UTC(2026, 5, 12, 15)),
    });
    const lines = await loadSaleLines(db, f.clinic.id, { from: d("2026-06-12"), to: d("2026-06-12") }, f.tz);
    expect(lines.map((l) => l.netCents).sort()).toEqual([1_800_000, 2_700_000]);
    expect(lines.reduce((n, l) => n + l.netCents, 0)).toBe(4_500_000);
  });
});

describe("helpers", () => {
  it("rangeInstants cubre el día completo en la zona de la clínica", () => {
    const { start, end } = rangeInstants({ from: d("2026-06-01"), to: d("2026-06-01") }, "America/Argentina/Buenos_Aires");
    expect(start.toISOString()).toBe("2026-06-01T03:00:00.000Z");
    expect(end.toISOString()).toBe("2026-06-02T03:00:00.000Z");
  });

  it("primaryOwnerOf prefiere al principal", () => {
    expect(primaryOwnerOf([{ isPrimary: false, n: 1 }, { isPrimary: true, n: 2 }])?.n).toBe(2);
    expect(primaryOwnerOf([{ isPrimary: false, n: 1 }])?.n).toBe(1);
    expect(primaryOwnerOf([])).toBeUndefined();
  });
});

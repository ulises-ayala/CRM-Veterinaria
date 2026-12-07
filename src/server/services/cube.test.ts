import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { clampCubeRange, loadFacts, runCube } from "./cube";
import { createTestDb, seedAnalytics, seedClinic } from "./test-utils";
import { normalizeCubeConfig } from "@/lib/cube";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const d = (s: string) => parseDateInput(s)!;
const RANGE = { from: d("2026-03-01"), to: d("2026-06-15") };

describe("clampCubeRange", () => {
  it("acota a 24 meses hacia atrás desde el fin", () => {
    const r = clampCubeRange({ from: d("2020-01-01"), to: d("2026-06-15") });
    expect(r.clamped).toBe(true);
    expect(r.range.from.toISOString().slice(0, 10)).toBe("2024-07-01");
    expect(r.range.to.toISOString().slice(0, 10)).toBe("2026-06-15");
  });

  it("no toca un período que ya entra", () => {
    const input = { from: d("2025-07-01"), to: d("2026-06-15") };
    expect(clampCubeRange(input)).toEqual({ range: input, clamped: false });
  });
});

describe("loadFacts", () => {
  it("ventas: una fila por renglón con todas sus dimensiones", async () => {
    const f = await seedAnalytics(db);
    const rows = await loadFacts(db, f.clinic.id, "ventas", RANGE, f.tz);
    expect(rows).toHaveLength(6); // 4 ventas con 1 renglón + 1 con 2 (+ la de marzo)
    const r = rows.find((x) => x.dims.producto === "Alimento 3 kg" && x.qty === 2000)!;
    expect(r.dims).toMatchObject({ mes: "2026-06", rubro: "Alimentos", tipo: "Producto", vendedor: "Dra. Admin", medio: "Mixto", especie: "Perro", zona: "Ramos Mejía" });
    expect(r.revenue).toBe(4_000_000);
  });

  it("atenciones: tipo, categoría, profesional, especie y zona", async () => {
    const f = await seedAnalytics(db);
    const rows = await loadFacts(db, f.clinic.id, "atenciones", RANGE, f.tz);
    expect(rows).toHaveLength(4);
    const vac = rows.find((x) => x.dims.tipo === "Antirrábica")!;
    expect(vac.dims).toMatchObject({ mes: "2026-06", categoria: "Vacunas", profesional: "Dr. Vet", especie: "Perro", zona: "Ramos Mejía" });
    expect(rows.find((x) => x.dims.especie === "Perro" && x.dims.zona === "Haedo")?.dims.profesional).toBe("Sin dato");
  });

  it("turnos: estado, servicio y profesional", async () => {
    const f = await seedAnalytics(db);
    const rows = await loadFacts(db, f.clinic.id, "turnos", RANGE, f.tz);
    expect(rows).toHaveLength(6);
    expect(rows.filter((r) => r.dims.estado === "Atendido")).toHaveLength(3);
    expect(rows.every((r) => r.dims.servicio === "Sin servicio")).toBe(true);
  });

  it("no mezcla clínicas", async () => {
    const f = await seedAnalytics(db);
    const other = await seedClinic(db);
    await db.event.create({ data: { clinicId: other.clinic.id, petId: other.pet.id, eventTypeId: other.consult.id, date: d("2026-06-10") } });
    expect(await loadFacts(db, f.clinic.id, "atenciones", RANGE, f.tz)).toHaveLength(4);
  });
});

describe("runCube", () => {
  it("ventas por rubro y mes: totales por fila, por columna y general", async () => {
    const f = await seedAnalytics(db);
    const { result } = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "ventas", fila: "rubro", col: "mes", medida: "revenue" }), RANGE);
    expect(result.cols.map((c) => c.key)).toEqual(["2026-03", "2026-05", "2026-06"]);
    // Alimentos: mayo (a cuenta, 20.000) y junio (60.000); Sin rubro: marzo (30.000), mayo (30.000), junio (30.000)
    const alim = result.rows.findIndex((r) => r.label === "Alimentos");
    expect(result.cells[alim]).toEqual([0, 2_000_000, 6_000_000]);
    expect(result.rowTotals[alim]).toBe(8_000_000);
    expect(result.grand).toBe(17_000_000);
    expect(result.colTotals.reduce((a, b) => a + b, 0)).toBe(result.grand);
    expect(result.rows.map((r) => r.label)).toEqual(["Sin rubro", "Alimentos"]); // ordenado por total (90.000 vs 80.000)
  });

  it("ticket promedio y tickets distintos", async () => {
    const f = await seedAnalytics(db);
    const avg = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "ventas", fila: "vendedor", col: "ninguna", medida: "avg" }), RANGE);
    expect(avg.result.hasCols).toBe(false);
    expect(avg.result.grand).toBe(Math.round(17_000_000 / 5));
    const tickets = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "ventas", fila: "rubro", col: "ninguna", medida: "groups" }), RANGE);
    expect(tickets.result.grand).toBe(5);
  });

  it("atenciones por tipo y mes, y pacientes distintos", async () => {
    const f = await seedAnalytics(db);
    const { result } = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "atenciones", fila: "tipo", col: "mes", medida: "count" }), RANGE);
    expect(result.grand).toBe(4);
    const cons = result.rows.findIndex((r) => r.label === "Consulta general");
    expect(result.rowTotals[cons]).toBe(2);
    const patients = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "atenciones", fila: "especie", col: "ninguna", medida: "groups" }), RANGE);
    expect(patients.result.grand).toBe(2); // Firulais y Rex
  });

  it("turnos por estado", async () => {
    const f = await seedAnalytics(db);
    const { result } = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "turnos", fila: "estado", col: "ninguna" }), RANGE);
    expect(Object.fromEntries(result.rows.map((r, i) => [r.label, result.rowTotals[i]]))).toEqual({ Atendido: 3, Cancelado: 2, "No vino": 1 });
  });

  it("un período sin datos devuelve vacío y avisa si se recortó", async () => {
    const f = await seedAnalytics(db);
    const out = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({}), { from: d("2010-01-01"), to: d("2010-02-01") });
    expect(out.result.empty).toBe(true);
    const long = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({}), { from: d("2010-01-01"), to: d("2026-06-15") });
    expect(long.clamped).toBe(true);
    expect(long.result.empty).toBe(false);
  });

  it("junta en 'Otros' los renglones de más de 20 filas", async () => {
    const f = await seedAnalytics(db);
    for (let i = 0; i < 25; i++) {
      const p = await db.product.create({ data: { clinicId: f.clinic.id, kind: "PRODUCT", code: `X${i}`, name: `Producto ${String(i).padStart(2, "0")}`, priceCents: 1000 } });
      await db.sale.create({
        data: {
          clinicId: f.clinic.id, number: 1000 + i, status: "COMPLETED", subtotalCents: 1000, totalCents: 1000, paidCents: 1000, completedAt: new Date(Date.UTC(2026, 5, 9, 15)),
          items: { create: { productId: p.id, description: p.name, qtyMilli: 1000, listPriceCents: 1000, unitPriceCents: 1000, lineTotalCents: 1000 } },
        },
      });
    }
    const { result } = await runCube(db, f.clinic.id, f.tz, normalizeCubeConfig({ hecho: "ventas", fila: "producto", col: "ninguna", medida: "revenue" }), { from: d("2026-06-09"), to: d("2026-06-09") });
    expect(result.rows).toHaveLength(21);
    expect(result.rows.at(-1)).toMatchObject({ label: "Otros", isOthers: true });
    expect(result.foldedRows).toBe(5);
    expect(result.grand).toBe(25_000);
  });
});

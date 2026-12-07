import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { clientDebtReport, inactiveClientsReport, overdueReport, reportOptions, runReport, salesByRubroReport, visitLogReport } from "./reports";
import { createTestDb, seedAnalytics, seedClinic } from "./test-utils";
import { applySort, parseReportParams, reportCsv, type ReportKey } from "@/lib/reports";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

type F = Awaited<ReturnType<typeof seedAnalytics>>;
const params = (f: F, key: ReportKey, sp: Record<string, string> = {}) =>
  parseReportParams(key, { periodo: "custom", desde: "2026-04-01", hasta: "2026-06-15", ...sp }, f.today);
const col = (rows: Record<string, unknown>[], k: string) => rows.map((r) => r[k]);

describe("visitLogReport", () => {
  it("lista las atenciones del período, de la más nueva a la más vieja, con dueño, profesional y link", async () => {
    const f = await seedAnalytics(db);
    const t = await visitLogReport(db, f.clinic.id, params(f, "bitacora"));
    expect(col(t.rows, "date")).toEqual(["2026-06-12", "2026-06-10", "2026-05-20", "2026-04-01"]);
    const consulta = t.rows[1];
    expect(consulta).toMatchObject({ pet: "Firulais", owner: "Ana Test", type: "Consulta general", professional: "Dr. Vet", category: "Consultas" });
    expect(consulta.notes).toContain("picazón");
    expect(String(consulta.petHref)).toMatch(/^\/panel\/mascotas\//);
    expect(String(consulta.ownerHref)).toMatch(/^\/panel\/duenos\//);
    expect(t.rows[3].professional).toBeNull();
    expect(t.truncated).toBe(false);
    expect(t.summary).toBe("4 atenciones en el período.");
  });

  it("filtra por categoría, tipo y profesional", async () => {
    const f = await seedAnalytics(db);
    const byCat = await visitLogReport(db, f.clinic.id, params(f, "bitacora", { categoria: "VACCINE" }));
    expect(col(byCat.rows, "type")).toEqual(["Antirrábica"]);
    const byType = await visitLogReport(db, f.clinic.id, params(f, "bitacora", { tipo: f.consult.id }));
    expect(byType.rows).toHaveLength(2);
    const byVet = await visitLogReport(db, f.clinic.id, params(f, "bitacora", { profesional: f.vet.id }));
    expect(col(byVet.rows, "date")).toEqual(["2026-06-12", "2026-06-10"]);
  });

  it("no trae atenciones de otra clínica aunque se pase su id de tipo o profesional", async () => {
    const f = await seedAnalytics(db);
    const other = await seedClinic(db);
    await db.event.create({ data: { clinicId: other.clinic.id, petId: other.pet.id, eventTypeId: other.consult.id, date: new Date(Date.UTC(2026, 5, 10, 12)) } });
    const all = await visitLogReport(db, f.clinic.id, params(f, "bitacora"));
    expect(all.rows).toHaveLength(4);
    const spoof = await visitLogReport(db, f.clinic.id, params(f, "bitacora", { tipo: other.consult.id }));
    expect(spoof.rows).toHaveLength(0);
  });

  it("sin datos devuelve una tabla vacía con un resumen claro", async () => {
    const f = await seedAnalytics(db);
    const t = await visitLogReport(db, f.clinic.id, params(f, "bitacora", { desde: "2020-01-01", hasta: "2020-01-31" }));
    expect(t.rows).toEqual([]);
    expect(t.summary).toBe("No hay atenciones con estos filtros.");
  });
});

describe("inactiveClientsReport", () => {
  const run = (f: F, meses: string) => inactiveClientsReport(db, f.clinic.id, params(f, "sin-actividad", { meses }), f.tz, f.today);

  it("a 6 meses: solo los que no tuvieron atención, compra ni turno (los cancelados no cuentan)", async () => {
    const f = await seedAnalytics(db);
    const t = await run(f, "6");
    expect(col(t.rows, "owner").sort()).toEqual(["Elías Rey", "Viejo SinNada"]);
    const eli = t.rows.find((r) => r.owner === "Elías Rey")!;
    expect(eli).toMatchObject({ lastActivity: "2025-01-10", activityKind: "Atención", pets: "Toto", days: 521 });
    const viejo = t.rows.find((r) => r.owner === "Viejo SinNada")!;
    expect(viejo).toMatchObject({ lastActivity: null, activityKind: "Sin actividad" });
  });

  it("a 3 meses suma al que solo compró hace más tiempo; a 12 meses, menos", async () => {
    const f = await seedAnalytics(db);
    const three = await run(f, "3");
    expect(col(three.rows, "owner").sort()).toEqual(["Beto Gómez", "Elías Rey", "Viejo SinNada"]);
    const beto = three.rows.find((r) => r.owner === "Beto Gómez")!;
    expect(beto).toMatchObject({ lastActivity: "2026-03-01", activityKind: "Compra" });
    const twelve = await run(f, "12");
    expect(col(twelve.rows, "owner").sort()).toEqual(["Elías Rey", "Viejo SinNada"]);
  });

  it("deja afuera a los clientes recién cargados y a los que solo tienen mascotas fallecidas", async () => {
    const f = await seedAnalytics(db);
    const names = col((await run(f, "3")).rows, "owner");
    expect(names).not.toContain("Nuevo Cliente");
    expect(names).not.toContain("Dora Luna");
    expect(names).not.toContain("Ana Test");
  });

  it("un turno futuro o atendido cuenta como actividad", async () => {
    const f = await seedAnalytics(db);
    await db.appointment.create({ data: { clinicId: f.clinic.id, petId: f.toto.id, startsAt: new Date(Date.UTC(2026, 6, 1, 14)), reason: "Control", status: "SCHEDULED" } });
    const t = await run(f, "6");
    expect(col(t.rows, "owner")).not.toContain("Elías Rey");
  });

  it("ordena por días sin venir, de más a menos", async () => {
    const f = await seedAnalytics(db);
    const t = await run(f, "3");
    const sorted = applySort(t, "", "desc").table.rows;
    const days = col(sorted, "days") as number[];
    expect(days).toEqual([...days].sort((a, b) => b - a));
  });
});

describe("clientDebtReport", () => {
  it("lista a los que deben, con la deuda más vieja, los tramos y el total", async () => {
    const f = await seedAnalytics(db);
    const t = await clientDebtReport(db, f.clinic.id, f.tz, f.today);
    expect(col(t.rows, "owner")).toEqual(["Beto Gómez", "Ana Test"]); // 20.000 y 15.000
    const [beto, ana] = t.rows;
    expect(beto).toMatchObject({ total: 2_000_000, b90: 2_000_000, b0: 0, oldest: "2026-03-01", sales: 1 });
    expect(ana).toMatchObject({ total: 1_500_000, b0: 1_500_000, b90: 0, oldest: "2026-05-28" });
    expect(t.totals).toMatchObject({ total: 3_500_000, b0: 1_500_000, b90: 2_000_000, sales: 2 });
    expect(String(beto.ownerHref)).toMatch(/^\/panel\/caja\/cuentas\/clientes\//);
  });

  it("sin deudores no hay fila de totales", async () => {
    const other = await seedClinic(db);
    const t = await clientDebtReport(db, other.clinic.id, "America/Argentina/Buenos_Aires", new Date(Date.UTC(2026, 5, 15, 12)));
    expect(t.rows).toEqual([]);
    expect(t.totals).toBeNull();
    expect(t.summary).toBe("Nadie debe nada.");
  });

  it("un cliente de otra clínica no aparece", async () => {
    const f = await seedAnalytics(db);
    const other = await seedAnalytics(db);
    const a = await clientDebtReport(db, f.clinic.id, f.tz, f.today);
    const b = await clientDebtReport(db, other.clinic.id, other.tz, other.today);
    expect(a.rows).toHaveLength(2);
    expect(b.rows).toHaveLength(2);
    expect(a.totals).toEqual(b.totals);
  });
});

describe("salesByRubroReport", () => {
  const june = (f: F, agrupar: string) => params(f, "rubros", { desde: "2026-06-01", agrupar });

  it("por rubro: renglones, cantidad, ingresos, costo y margen solo donde hay costo", async () => {
    const f = await seedAnalytics(db);
    const t = await salesByRubroReport(db, f.clinic.id, june(f, "rubro"), f.tz);
    expect(t.rows).toHaveLength(2);
    const alimentos = t.rows.find((r) => r.rubro === "Alimentos")!;
    expect(alimentos).toMatchObject({ lines: 2, qty: 3, revenue: 6_000_000, cost: 3_600_000, margin: 2_400_000, marginPct: 0.4 });
    expect(alimentos.share).toBeCloseTo(6 / 9);
    const sin = t.rows.find((r) => r.rubro === "Sin rubro")!;
    expect(sin).toMatchObject({ revenue: 3_000_000, cost: null, margin: null, marginPct: null });
    expect(t.totals).toMatchObject({ revenue: 9_000_000, lines: 3, cost: 3_600_000, margin: 2_400_000, share: 1 });
    expect(t.columns.map((c) => c.key)).toEqual(["rubro", "lines", "qty", "revenue", "cost", "margin", "marginPct", "share"]);
  });

  it("por tipo y por rubro y tipo", async () => {
    const f = await seedAnalytics(db);
    const kind = await salesByRubroReport(db, f.clinic.id, june(f, "tipo"), f.tz);
    expect(col(kind.rows, "kind").sort()).toEqual(["Producto", "Servicio"]);
    expect(kind.columns.map((c) => c.key)).not.toContain("rubro");
    const both = await salesByRubroReport(db, f.clinic.id, june(f, "ambos"), f.tz);
    expect(both.rows).toHaveLength(2);
    expect(both.columns.map((c) => c.key).slice(0, 2)).toEqual(["rubro", "kind"]);
  });

  it("el CSV exporta plata en pesos y porcentajes como números", async () => {
    const f = await seedAnalytics(db);
    const t = await salesByRubroReport(db, f.clinic.id, june(f, "rubro"), f.tz);
    const lines = reportCsv(applySort(t, "revenue", "desc").table).slice(1).split("\r\n");
    expect(lines[0]).toBe("Rubro;Renglones;Cantidad;Ingresos ($);Costo ($);Margen ($);Margen % (%);% del total (%)");
    expect(lines[1]).toBe("Alimentos;2;3;60000;36000;24000;40;66,7");
    expect(lines.at(-2)).toMatch(/^Total;3;4;90000;36000;24000;40;100$/);
  });

  it("sin ventas en el período devuelve vacío", async () => {
    const f = await seedAnalytics(db);
    const t = await salesByRubroReport(db, f.clinic.id, params(f, "rubros", { desde: "2020-01-01", hasta: "2020-02-01" }), f.tz);
    expect(t.rows).toEqual([]);
    expect(t.totals).toBeNull();
  });
});

describe("overdueReport", () => {
  const run = (f: F, sp: Record<string, string> = {}) => overdueReport(db, f.clinic.id, params(f, "vencidos", sp), f.today, f.clinic.name);

  it("lista los vencidos abiertos de mascotas vivas, del más atrasado al menos, con contacto", async () => {
    const f = await seedAnalytics(db);
    const t = await run(f);
    expect(col(t.rows, "pet")).toEqual(["Misu", "Firulais", "Rex", "Rex"]);
    expect(col(t.rows, "days")).toEqual([106, 45, 14, 5]);
    expect(t.rows[0]).toMatchObject({ owner: "Beto Gómez", title: "Desparasitación interna", status: "Avisado", phone: "+54 9 11 5555-0002", wa: "WhatsApp" });
    expect(String(t.rows[0].waHref)).toContain("wa.me");
    expect(t.rows[1].status).toBe("Sin avisar");
    expect(t.summary).toBe("4 vencidos para avisar.");
  });

  it("filtra por categoría; 'Otros' incluye los recordatorios manuales", async () => {
    const f = await seedAnalytics(db);
    expect(col((await run(f, { categoria: "VACCINE" })).rows, "title")).toEqual(["Antirrábica"]);
    expect(col((await run(f, { categoria: "DEWORMING" })).rows, "pet")).toEqual(["Misu"]);
    expect(col((await run(f, { categoria: "CHECKUP" })).rows, "title")).toEqual(["Control"]);
    const other = await run(f, { categoria: "OTHER" });
    expect(col(other.rows, "title")).toEqual(["Revisar la herida"]);
    expect(other.rows[0].category).toBe("Manual");
  });

  it("la columna de WhatsApp es solo de pantalla: el CSV no la lleva", async () => {
    const f = await seedAnalytics(db);
    const csv = reportCsv(await run(f));
    expect(csv.split("\r\n")[0]).toBe("﻿Paciente;Dueño;Qué vence;Categoría;Vencía el;Atraso;Aviso;Teléfono");
  });

  it("sin vencidos devuelve vacío", async () => {
    const other = await seedClinic(db);
    const t = await overdueReport(db, other.clinic.id, parseReportParams("vencidos", {}, new Date(Date.UTC(2026, 5, 15, 12))), new Date(Date.UTC(2026, 5, 15, 12)), "X");
    expect(t.rows).toEqual([]);
    expect(t.summary).toBe("No hay nada vencido. Todo al día.");
  });
});

describe("runReport / reportOptions", () => {
  it("despacha por clave de reporte", async () => {
    const f = await seedAnalytics(db);
    const ctx = { timeZone: f.tz, today: f.today, clinicName: f.clinic.name };
    for (const key of ["bitacora", "sin-actividad", "deuda", "rubros", "vencidos"] as const) {
      const t = await runReport(db, f.clinic.id, ctx, params(f, key));
      expect(t.columns.length).toBeGreaterThan(3);
      expect(t.defaultSort.key).toBeTruthy();
    }
  });

  it("las opciones de filtro son solo de la clínica", async () => {
    const f = await seedAnalytics(db);
    await seedClinic(db);
    const o = await reportOptions(db, f.clinic.id);
    expect(o.professionals.map((p) => p.name).sort()).toEqual(["Dr. Vet", "Dra. Admin"]);
    expect(o.eventTypes.map((t) => t.name)).toEqual(expect.arrayContaining(["Antirrábica", "Consulta general", "Control"]));
    expect(o.eventTypes).toHaveLength(4);
  });
});

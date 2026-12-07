import { describe, expect, it } from "vitest";
import { parseDateInput } from "./dates";
import { CUBE, formatMeasure, normalizeCubeConfig, pivotCsv } from "./cube";
import { pivot } from "./pivot";
import { applySort, csvCell, exportColumns, formatCell, parseReportParams, reportCsv, sortRows, type ReportTable } from "./reports";

const today = parseDateInput("2026-12-06")!;

describe("parseReportParams", () => {
  it("usa los últimos 6 meses por defecto y valida el resto", () => {
    const p = parseReportParams("bitacora", {}, today);
    expect(p.preset).toBe("6months");
    expect(p.range.to.toISOString().slice(0, 10)).toBe("2026-12-06");
    expect(p.range.from.toISOString().slice(0, 10)).toBe("2026-07-01");
    expect(p.categoria).toBe("");
    expect(p.meses).toBe(6);
    expect(p.agrupar).toBe("rubro");
    expect(p.dir).toBe("desc");
  });

  it("descarta valores inválidos y acepta los válidos", () => {
    const p = parseReportParams("bitacora", { categoria: "NOPE", tipo: "x y;DROP", profesional: "abc123", meses: "7", agrupar: "zzz", dir: "asc" }, today);
    expect(p.categoria).toBe("");
    expect(p.tipo).toBe("");
    expect(p.profesional).toBe("abc123");
    expect(p.meses).toBe(6);
    expect(p.agrupar).toBe("rubro");
    expect(p.dir).toBe("asc");
    const q = parseReportParams("sin-actividad", { meses: "12" }, today);
    expect(q.meses).toBe(12);
    expect(parseReportParams("rubros", { agrupar: "ambos" }, today).agrupar).toBe("ambos");
  });

  it("las categorías válidas dependen del reporte", () => {
    expect(parseReportParams("bitacora", { categoria: "SURGERY" }, today).categoria).toBe("SURGERY");
    expect(parseReportParams("vencidos", { categoria: "SURGERY" }, today).categoria).toBe("");
    expect(parseReportParams("vencidos", { categoria: "VACCINE" }, today).categoria).toBe("VACCINE");
  });

  it("acepta un período personalizado", () => {
    const p = parseReportParams("bitacora", { periodo: "custom", desde: "2026-03-01", hasta: "2026-03-31" }, today);
    expect(p.range.from.toISOString().slice(0, 10)).toBe("2026-03-01");
    expect(p.range.to.toISOString().slice(0, 10)).toBe("2026-03-31");
  });
});

describe("formato de celdas", () => {
  it("formatea cada tipo para pantalla", () => {
    expect(formatCell("date", "2026-03-09")).toBe("09/03/2026");
    expect(formatCell("int", 12345)).toBe("12.345");
    expect(formatCell("percent", 0.125)).toBe("12,5%");
    expect(formatCell("days", 1)).toBe("1 día");
    expect(formatCell("days", 45)).toBe("45 días");
    expect(formatCell("money", 1_250_000)).toContain("12.500");
    expect(formatCell("money", 1_250_049)).toBe(formatCell("money", 1_250_000));
    expect(formatCell("money", 0)).toBe("—");
    expect(formatCell("text", null)).toBe("—");
  });

  it("para el CSV deja números reales y fechas dd/MM/yyyy", () => {
    expect(csvCell("money", 1_250_050)).toBe(12500.5);
    expect(csvCell("percent", 0.125)).toBe(12.5);
    expect(csvCell("date", "2026-03-09")).toBe("09/03/2026");
    expect(csvCell("int", 7)).toBe(7);
    expect(csvCell("text", null)).toBe("");
  });
});

const TABLE: ReportTable = {
  columns: [
    { key: "name", label: "Nombre", kind: "text" },
    { key: "total", label: "Debe", kind: "money" },
    { key: "when", label: "Desde", kind: "date" },
    { key: "wa", label: "Avisar", kind: "text", fixed: true, screenOnly: true },
  ],
  rows: [
    { name: "Ñandú; Ana", total: 500_000, when: "2026-01-02", wa: "WhatsApp" },
    { name: 'Beto "el" Gómez', total: 1_500_000, when: "2025-12-31", wa: null },
    { name: "Carla", total: null, when: null, wa: null },
  ],
  totals: { total: 2_000_000 },
  truncated: false,
  totalRows: 3,
  summary: "3 filas",
  defaultSort: { key: "total", dir: "desc" },
};

describe("sortRows / applySort", () => {
  it("ordena números y textos, y deja los nulos al final en ambos sentidos", () => {
    expect(sortRows(TABLE.rows, "total", "desc").map((r) => r.name)).toEqual(['Beto "el" Gómez', "Ñandú; Ana", "Carla"]);
    expect(sortRows(TABLE.rows, "total", "asc").map((r) => r.name)).toEqual(["Ñandú; Ana", 'Beto "el" Gómez', "Carla"]);
    expect(sortRows(TABLE.rows, "name", "asc").map((r) => r.name)).toEqual(['Beto "el" Gómez', "Carla", "Ñandú; Ana"]);
  });

  it("usa el orden por defecto si la columna no existe o es de acciones", () => {
    expect(applySort(TABLE, "inventada", "asc").key).toBe("total");
    expect(applySort(TABLE, "wa", "asc").key).toBe("total");
    expect(applySort(TABLE, "name", "asc")).toMatchObject({ key: "name", dir: "asc" });
  });
});

describe("reportCsv", () => {
  it("escapa ; y comillas, deja afuera las columnas de acción y agrega la fila de totales", () => {
    expect(exportColumns(TABLE).map((c) => c.key)).toEqual(["name", "total", "when"]);
    const csv = reportCsv(TABLE);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe("Nombre;Debe ($);Desde");
    expect(lines[1]).toBe('"Ñandú; Ana";5000;02/01/2026');
    expect(lines[2]).toBe('"Beto ""el"" Gómez";15000;31/12/2025');
    expect(lines[3]).toBe("Carla;;");
    expect(lines[4]).toBe("Total;20000;");
  });
});

describe("cubo", () => {
  it("normaliza la configuración de la URL y vuelve a los valores por defecto", () => {
    expect(normalizeCubeConfig({})).toEqual({ fact: "ventas", rowDim: "rubro", colDim: "mes", measure: "revenue" });
    expect(normalizeCubeConfig({ hecho: "atenciones", fila: "profesional", col: "ninguna", medida: "groups" })).toEqual({ fact: "atenciones", rowDim: "profesional", colDim: null, measure: "groups" });
    // dimensión de otro hecho, medida inexistente
    expect(normalizeCubeConfig({ hecho: "turnos", fila: "rubro", medida: "revenue" })).toMatchObject({ fact: "turnos", rowDim: "estado", measure: "count" });
  });

  it("nunca repite la misma dimensión en filas y columnas", () => {
    const c = normalizeCubeConfig({ hecho: "ventas", fila: "mes", col: "mes" });
    expect(c.rowDim).toBe("mes");
    expect(c.colDim).not.toBe("mes");
  });

  it("todos los hechos tienen el mes y su medida por defecto declarada", () => {
    for (const f of Object.values(CUBE)) {
      expect(f.dimensions.some((d) => d.key === "mes" && d.chronological)).toBe(true);
      expect(f.measures.some((m) => m.key === f.defaultMeasure)).toBe(true);
      expect(f.dimensions.some((d) => d.key === f.defaultRow)).toBe(true);
    }
  });

  it("formatMeasure y pivotCsv", () => {
    expect(formatMeasure("int", 1234)).toBe("1.234");
    expect(formatMeasure("qty", 2500)).toBe("2,5");
    const r = pivot(
      [
        { dims: { a: "X;1", b: "m1" }, count: 1, revenue: 150_000, qty: 0 },
        { dims: { a: "Y", b: "m2" }, count: 1, revenue: 50_000, qty: 0 },
      ],
      { rowDim: "a", colDim: "b", measure: "revenue", chronological: ["b"] },
    );
    const lines = pivotCsv(r, "Rubro", "money").slice(1).split("\r\n");
    expect(lines[0]).toBe("Rubro;m1;m2;Total");
    expect(lines[1]).toBe('"X;1";1500;0;1500');
    expect(lines[3]).toBe("Total;1500;500;2000");
  });
});

import { describe, expect, it } from "vitest";
import { pivot, type FactRow } from "./pivot";

const row = (dims: Record<string, string>, revenue = 0, group?: string, qty = 0): FactRow => ({ dims, count: 1, revenue, qty, group });

const SALES: FactRow[] = [
  row({ rubro: "Alimento", mes: "2026-01" }, 1000, "s1", 2000),
  row({ rubro: "Alimento", mes: "2026-02" }, 3000, "s2", 1000),
  row({ rubro: "Alimento", mes: "2026-02" }, 500, "s3", 1000),
  row({ rubro: "Consultas", mes: "2026-01" }, 2000, "s1", 1000),
  row({ rubro: "Higiene", mes: "2026-02" }, 100, "s4", 1000),
];

describe("pivot", () => {
  it("agrega por una dimensión y ordena por total descendente", () => {
    const r = pivot(SALES, { rowDim: "rubro", measure: "revenue" });
    expect(r.rows.map((x) => x.label)).toEqual(["Alimento", "Consultas", "Higiene"]);
    expect(r.hasCols).toBe(false);
    expect(r.rowTotals).toEqual([4500, 2000, 100]);
    expect(r.grand).toBe(6600);
    expect(r.cells).toEqual([[4500], [2000], [100]]);
  });

  it("arma filas x columnas con totales por fila y por columna", () => {
    const r = pivot(SALES, { rowDim: "rubro", colDim: "mes", measure: "revenue", chronological: ["mes"] });
    expect(r.cols.map((c) => c.key)).toEqual(["2026-01", "2026-02"]);
    expect(r.cells).toEqual([
      [1000, 3500],
      [2000, 0],
      [0, 100],
    ]);
    expect(r.colTotals).toEqual([3000, 3600]);
    expect(r.rowTotals).toEqual([4500, 2000, 100]);
    expect(r.grand).toBe(6600);
    expect(r.max).toBe(3500);
  });

  it("cuenta renglones, suma cantidades y tickets distintos", () => {
    expect(pivot(SALES, { rowDim: "rubro", measure: "count" }).grand).toBe(5);
    expect(pivot(SALES, { rowDim: "rubro", measure: "qty" }).grand).toBe(6000);
    // s1 aparece en dos rubros pero es un solo ticket en el total
    const t = pivot(SALES, { rowDim: "rubro", measure: "groups" });
    expect(t.grand).toBe(4);
    expect(t.rowTotals).toEqual([3, 1, 1]);
  });

  it("el ticket promedio usa tickets distintos, también en los totales", () => {
    const r = pivot(SALES, { rowDim: "rubro", measure: "avg" });
    expect(r.grand).toBe(Math.round(6600 / 4));
    // ordena por el ticket promedio: Consultas (2000) y Alimento (4500 / 3 tickets = 1500)
    expect(r.rows.map((x) => x.label)).toEqual(["Consultas", "Alimento", "Higiene"]);
    expect(r.rowTotals).toEqual([2000, 1500, 100]);
  });

  it("junta lo que pasa del máximo en 'Otros' sin perder el total", () => {
    const many = Array.from({ length: 6 }, (_, i) => row({ rubro: `R${i}` }, (6 - i) * 100, `s${i}`));
    const r = pivot(many, { rowDim: "rubro", measure: "revenue", maxRows: 3 });
    expect(r.rows.map((x) => x.label)).toEqual(["R0", "R1", "R2", "Otros"]);
    expect(r.rows[3].isOthers).toBe(true);
    expect(r.rowTotals).toEqual([600, 500, 400, 600]);
    expect(r.grand).toBe(2100);
    expect(r.foldedRows).toBe(3);
  });

  it("'Otros' recalcula bien los tickets distintos del resto", () => {
    const data = [row({ r: "A" }, 100, "x"), row({ r: "B" }, 100, "x"), row({ r: "C" }, 100, "x"), row({ r: "A" }, 100, "y")];
    const r = pivot(data, { rowDim: "r", measure: "groups", maxRows: 1 });
    expect(r.rows.map((x) => x.label)).toEqual(["A", "Otros"]);
    expect(r.rowTotals).toEqual([2, 1]); // B y C comparten el ticket x
  });

  it("recorta las columnas que no son de tiempo y respeta las cronológicas", () => {
    const data = ["a", "b", "c", "d"].map((c, i) => row({ rubro: "X", canal: c, mes: `2026-0${i + 1}` }, (i + 1) * 10));
    const byCanal = pivot(data, { rowDim: "rubro", colDim: "canal", measure: "revenue", maxCols: 2 });
    expect(byCanal.cols.map((c) => c.label)).toEqual(["d", "c", "Otros"]);
    const byMes = pivot(data, { rowDim: "rubro", colDim: "mes", measure: "revenue", maxCols: 2, chronological: ["mes"] });
    expect(byMes.cols).toHaveLength(4);
    expect(byMes.cols.map((c) => c.key)).toEqual(["2026-01", "2026-02", "2026-03", "2026-04"]);
  });

  it("usa labelOf y 'Sin dato' para los vacíos", () => {
    const r = pivot([row({ mes: "2026-03" }, 1), row({ mes: "" }, 1)], { rowDim: "mes", measure: "count", chronological: ["mes"], labelOf: (_d, v) => (v ? `M${v}` : "Sin dato") });
    expect(r.rows.map((x) => x.label)).toEqual(["Sin dato", "M2026-03"]);
  });

  it("sin filas devuelve un resultado vacío", () => {
    const r = pivot([], { rowDim: "rubro", colDim: "mes", measure: "revenue" });
    expect(r.empty).toBe(true);
    expect(r.rows).toEqual([]);
    expect(r.grand).toBe(0);
    expect(r.max).toBe(0);
  });

  it("desempata por nombre de forma estable", () => {
    const r = pivot([row({ a: "Beta" }, 10), row({ a: "Alfa" }, 10)], { rowDim: "a", measure: "revenue" });
    expect(r.rows.map((x) => x.label)).toEqual(["Alfa", "Beta"]);
  });
});

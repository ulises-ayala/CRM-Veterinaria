import { csvMoney, toCsv } from "./csv";
import { formatARSWhole } from "./money";
import type { MeasureKey, PivotResult } from "./pivot";
import { monthLabel } from "./stats";

/**
 * Catálogo del cubo de análisis: qué hechos hay, con qué dimensiones se pueden abrir y qué se mide.
 * Lo comparten el formulario, la URL (validación) y el servicio que trae los datos.
 */
export const CUBE_FACTS = ["ventas", "atenciones", "turnos"] as const;
export type CubeFact = (typeof CUBE_FACTS)[number];

export interface CubeDimension {
  key: string;
  label: string;
  /** Se ordena por fecha en vez de por total. */
  chronological?: boolean;
}

export interface CubeMeasure {
  key: MeasureKey;
  label: string;
  kind: "int" | "money" | "qty";
}

export interface CubeFactDef {
  key: CubeFact;
  label: string;
  description: string;
  /** Qué cuenta una fila del cubo. */
  rowNoun: string;
  dimensions: CubeDimension[];
  measures: CubeMeasure[];
  defaultRow: string;
  defaultCol: string | null;
  defaultMeasure: MeasureKey;
  /** Los hechos con plata se piden con el permiso de finanzas. */
  needsFinance: boolean;
}

const MONTH: CubeDimension = { key: "mes", label: "Mes", chronological: true };

export const CUBE: Record<CubeFact, CubeFactDef> = {
  ventas: {
    key: "ventas",
    label: "Ventas",
    description: "Renglones de ventas cobradas (sin anuladas).",
    rowNoun: "renglones",
    dimensions: [
      MONTH,
      { key: "rubro", label: "Rubro" },
      { key: "producto", label: "Producto o servicio" },
      { key: "tipo", label: "Producto / servicio" },
      { key: "vendedor", label: "Vendedor" },
      { key: "medio", label: "Medio de pago" },
      { key: "especie", label: "Especie" },
      { key: "zona", label: "Zona" },
    ],
    measures: [
      { key: "revenue", label: "Ingresos", kind: "money" },
      { key: "count", label: "Renglones", kind: "int" },
      { key: "qty", label: "Cantidad vendida", kind: "qty" },
      { key: "groups", label: "Tickets", kind: "int" },
      { key: "avg", label: "Ticket promedio", kind: "money" },
    ],
    defaultRow: "rubro",
    defaultCol: "mes",
    defaultMeasure: "revenue",
    needsFinance: true,
  },
  atenciones: {
    key: "atenciones",
    label: "Atenciones",
    description: "Eventos de la historia clínica: consultas, vacunas, cirugías, estudios…",
    rowNoun: "atenciones",
    dimensions: [
      MONTH,
      { key: "tipo", label: "Tipo de atención" },
      { key: "categoria", label: "Categoría" },
      { key: "profesional", label: "Profesional" },
      { key: "especie", label: "Especie" },
      { key: "zona", label: "Zona" },
    ],
    measures: [
      { key: "count", label: "Atenciones", kind: "int" },
      { key: "groups", label: "Pacientes distintos", kind: "int" },
    ],
    defaultRow: "tipo",
    defaultCol: "mes",
    defaultMeasure: "count",
    needsFinance: false,
  },
  turnos: {
    key: "turnos",
    label: "Turnos",
    description: "Turnos de la agenda, de cualquier estado.",
    rowNoun: "turnos",
    dimensions: [
      MONTH,
      { key: "estado", label: "Estado" },
      { key: "servicio", label: "Servicio" },
      { key: "profesional", label: "Profesional" },
      { key: "especie", label: "Especie" },
      { key: "zona", label: "Zona" },
    ],
    measures: [
      { key: "count", label: "Turnos", kind: "int" },
      { key: "groups", label: "Pacientes distintos", kind: "int" },
    ],
    defaultRow: "estado",
    defaultCol: "mes",
    defaultMeasure: "count",
    needsFinance: false,
  },
};

export function isCubeFact(v: string | undefined | null): v is CubeFact {
  return !!v && (CUBE_FACTS as readonly string[]).includes(v);
}

/** Máximo de meses que abarca un cubo: acota lo que se lee de la base. */
export const CUBE_MAX_MONTHS = 24;

/** Texto de una celda de dimensión ("2026-03" → "mar 26"). */
export function cubeLabelOf(dim: string, value: string): string {
  if (dim === "mes") return monthLabel(value);
  return value || "Sin dato";
}

export interface CubeConfig {
  fact: CubeFact;
  rowDim: string;
  colDim: string | null;
  measure: MeasureKey;
}

/** Valida y completa la configuración que llega por URL: lo inválido vuelve al valor por defecto. */
export function normalizeCubeConfig(input: { hecho?: string; fila?: string; col?: string; medida?: string }): CubeConfig {
  const fact: CubeFact = isCubeFact(input.hecho) ? input.hecho : "ventas";
  const def = CUBE[fact];
  const dimKeys = def.dimensions.map((d) => d.key);
  const rowDim = input.fila && dimKeys.includes(input.fila) ? input.fila : def.defaultRow;
  let colDim: string | null;
  if (input.col === "ninguna") colDim = null;
  else if (input.col && dimKeys.includes(input.col)) colDim = input.col;
  else colDim = def.defaultCol;
  if (colDim === rowDim) colDim = dimKeys.find((k) => k !== rowDim && k !== colDim) ?? null;
  const measure = def.measures.find((m) => m.key === input.medida)?.key ?? def.defaultMeasure;
  return { fact, rowDim, colDim, measure };
}

/** Valor de una celda del cubo para mostrar en pantalla. */
export function formatMeasure(kind: CubeMeasure["kind"], value: number): string {
  if (kind === "money") return formatARSWhole(value);
  if (kind === "qty") return (value / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 });
  return value.toLocaleString("es-AR");
}

/** CSV de la tabla dinámica: fila, columnas y totales, con números reales (plata en pesos, cantidades en unidades). */
export function pivotCsv(result: PivotResult, rowLabel: string, kind: CubeMeasure["kind"]): string {
  const num = (v: number): number => (kind === "money" ? csvMoney(v) : kind === "qty" ? v / 1000 : v);
  const headers = [rowLabel, ...(result.hasCols ? result.cols.map((c) => c.label) : []), "Total"];
  const body = result.rows.map((r, i) => [r.label, ...(result.hasCols ? result.cells[i].map(num) : []), num(result.rowTotals[i])]);
  if (result.rows.length) body.push(["Total", ...(result.hasCols ? result.colTotals.map(num) : []), num(result.grand)]);
  return toCsv(headers, body);
}

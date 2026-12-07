import { EVENT_CATEGORIES } from "./constants";
import { csvDate, csvMoney, toCsv, type CsvValue } from "./csv";
import { formatDate, parseDateInput } from "./dates";
import { formatARSWhole } from "./money";
import { isPeriodPreset, resolvePeriod, type DateRange, type PeriodPreset } from "./periods";

/** Reportes predefinidos de Estadísticas. La clave es la que va en la URL (?reporte=…). */
export const REPORT_KEYS = ["bitacora", "sin-actividad", "deuda", "rubros", "vencidos"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export interface ReportDef {
  key: ReportKey;
  label: string;
  description: string;
  /** Usa el selector de período. */
  usesPeriod: boolean;
  /** Muestra plata o costos: solo con el permiso de finanzas. */
  needsFinance: boolean;
}

export const REPORTS: Record<ReportKey, ReportDef> = {
  bitacora: {
    key: "bitacora",
    label: "Bitácora de visitas",
    description: "Todas las atenciones del período: quién vino, qué se le hizo y quién lo atendió.",
    usesPeriod: true,
    needsFinance: false,
  },
  "sin-actividad": {
    key: "sin-actividad",
    label: "Clientes sin actividad",
    description: "Clientes que no tuvieron atenciones, compras ni turnos hace tiempo. Ideal para una campaña de reencuentro.",
    usesPeriod: false,
    needsFinance: false,
  },
  deuda: {
    key: "deuda",
    label: "Deuda de clientes",
    description: "Quién debe plata, cuánto y hace cuánto, con la antigüedad por tramos.",
    usesPeriod: false,
    needsFinance: true,
  },
  rubros: {
    key: "rubros",
    label: "Ventas por rubro",
    description: "Cuánto se vendió por rubro y por tipo (producto o servicio), con costo y margen cuando se conoce.",
    usesPeriod: true,
    needsFinance: true,
  },
  vencidos: {
    key: "vencidos",
    label: "Vencidos",
    description: "Vacunas, desparasitaciones y controles que ya pasaron su fecha, con el contacto del dueño.",
    usesPeriod: false,
    needsFinance: false,
  },
};

export function isReportKey(v: string | undefined | null): v is ReportKey {
  return !!v && (REPORT_KEYS as readonly string[]).includes(v);
}

/** Período de Estadísticas cuando la URL no dice nada: últimos 6 meses (el mes en curso es muy poco para ver tendencias). */
export const STATS_DEFAULT_PRESET: PeriodPreset = "6months";

export const INACTIVITY_MONTHS = [3, 6, 12] as const;
export type InactivityMonths = (typeof INACTIVITY_MONTHS)[number];
export const RUBRO_GROUPINGS = ["rubro", "tipo", "ambos"] as const;
export type RubroGrouping = (typeof RUBRO_GROUPINGS)[number];
export const RUBRO_GROUPING_LABEL: Record<RubroGrouping, string> = { rubro: "Por rubro", tipo: "Por tipo", ambos: "Rubro y tipo" };

/** Categorías que se pueden filtrar en Vencidos (los recordatorios manuales caen en "Otros"). */
export const OVERDUE_CATEGORIES = ["VACCINE", "DEWORMING", "CHECKUP", "OTHER"] as const;

export interface ReportParams {
  key: ReportKey;
  preset: PeriodPreset;
  range: DateRange;
  /** Categoría de evento (Bitácora, Vencidos). "" = todas. */
  categoria: string;
  /** Tipo de evento (Bitácora). "" = todos. */
  tipo: string;
  /** Profesional (Bitácora). "" = todos. */
  profesional: string;
  meses: InactivityMonths;
  agrupar: RubroGrouping;
  orden: string;
  dir: "asc" | "desc";
}

type SP = Record<string, string | undefined>;
const id = (v: string | undefined) => (v && /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : "");

/** Interpreta y valida los parámetros de URL de un reporte (los mismos para la pantalla, la impresión y el CSV). */
export function parseReportParams(key: ReportKey, sp: SP, today: Date): ReportParams {
  const preset: PeriodPreset = isPeriodPreset(sp.periodo) ? sp.periodo : STATS_DEFAULT_PRESET;
  const range = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const cats: readonly string[] = key === "vencidos" ? OVERDUE_CATEGORIES : EVENT_CATEGORIES;
  const m = Number(sp.meses);
  return {
    key,
    preset: range.preset,
    range: { from: range.from, to: range.to },
    categoria: cats.includes(sp.categoria ?? "") ? sp.categoria! : "",
    tipo: id(sp.tipo),
    profesional: id(sp.profesional),
    meses: (INACTIVITY_MONTHS as readonly number[]).includes(m) ? (m as InactivityMonths) : 6,
    agrupar: (RUBRO_GROUPINGS as readonly string[]).includes(sp.agrupar ?? "") ? (sp.agrupar as RubroGrouping) : "rubro",
    orden: (sp.orden ?? "").slice(0, 30),
    dir: sp.dir === "asc" ? "asc" : "desc",
  };
}

// ───────────────────────── Tabla de reporte ─────────────────────────

export type CellKind = "text" | "date" | "money" | "int" | "percent" | "decimal" | "days";
export type CellValue = string | number | null;
export type ReportRow = Record<string, CellValue>;

export interface ReportColumn {
  key: string;
  label: string;
  kind: CellKind;
  /** Clave del campo de la fila que trae el link de la celda (ej. "ownerHref"). */
  linkKey?: string;
  /** La columna no se ordena. */
  fixed?: boolean;
  /** Solo se ve en pantalla (acciones): no va al CSV ni a la impresión. */
  screenOnly?: boolean;
}

export interface ReportTable {
  columns: ReportColumn[];
  rows: ReportRow[];
  /** Fila de totales (mismas claves que las columnas; solo las que suman). */
  totals: ReportRow | null;
  /** Había más filas que el tope y se cortó. */
  truncated: boolean;
  /** Cuántas filas había en total (si se cortó). */
  totalRows: number;
  /** Aclaración que va debajo de la tabla (cómo se calcula algo). */
  note?: string;
  /** Resumen en una frase para el encabezado. */
  summary: string;
  /** Orden por defecto (clave de columna) y dirección. */
  defaultSort: { key: string; dir: "asc" | "desc" };
}

/** Texto para pantalla e impresión. */
export function formatCell(kind: CellKind, value: CellValue): string {
  if (value === null || value === undefined || value === "") return "—";
  switch (kind) {
    case "text":
      return String(value);
    case "date": {
      const d = parseDateInput(String(value));
      return d ? formatDate(d) : String(value);
    }
    case "money": {
      // En pantalla e impresión, pesos redondeados; un cero se lee mejor como guion (los tramos de deuda están llenos de ceros).
      const n = Number(value);
      return n === 0 ? "—" : formatARSWhole(n);
    }
    case "int":
      return Number(value).toLocaleString("es-AR");
    case "decimal":
      return Number(value).toLocaleString("es-AR", { maximumFractionDigits: 2 });
    case "percent":
      return `${(Number(value) * 100).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;
    case "days": {
      const n = Number(value);
      return n === 1 ? "1 día" : `${n.toLocaleString("es-AR")} días`;
    }
  }
}

/** Valor para el CSV: números como números (Excel los suma), fechas dd/MM/yyyy, plata con coma decimal. */
export function csvCell(kind: CellKind, value: CellValue): CsvValue {
  if (value === null || value === undefined || value === "") return "";
  switch (kind) {
    case "text":
      return String(value);
    case "date":
      return csvDate(String(value));
    case "money":
      return csvMoney(Number(value));
    case "percent":
      return Math.round(Number(value) * 1000) / 10;
    case "int":
    case "decimal":
    case "days":
      return Number(value);
  }
}

/** Columnas que se exportan e imprimen (sin las de acción). */
export const exportColumns = (table: ReportTable) => table.columns.filter((c) => !c.screenOnly);

export function reportCsv(table: ReportTable): string {
  const cols = exportColumns(table);
  const headers = cols.map((c) => (c.kind === "percent" ? `${c.label} (%)` : c.kind === "money" ? `${c.label} ($)` : c.label));
  const body = table.rows.map((r) => cols.map((c) => csvCell(c.kind, r[c.key] ?? null)));
  if (table.totals) body.push(cols.map((c, i) => (i === 0 ? "Total" : csvCell(c.kind, table.totals![c.key] ?? null))));
  return toCsv(headers, body);
}

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/** Ordena filas por una columna (nulos siempre al final). Devuelve una copia. */
export function sortRows(rows: ReportRow[], key: string, dir: "asc" | "desc"): ReportRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => {
      const x = a.r[key] ?? null;
      const y = b.r[key] ?? null;
      if (x === null && y === null) return a.i - b.i;
      if (x === null) return 1;
      if (y === null) return -1;
      const c = typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
      return c !== 0 ? c * sign : a.i - b.i;
    })
    .map((x) => x.r);
}

/** Aplica el orden pedido por URL (si la columna existe) o el orden por defecto del reporte. */
export function applySort(table: ReportTable, orden: string, dir: "asc" | "desc"): { table: ReportTable; key: string; dir: "asc" | "desc" } {
  const valid = table.columns.some((c) => c.key === orden && !c.fixed);
  const key = valid ? orden : table.defaultSort.key;
  const d = valid ? dir : table.defaultSort.dir;
  return { table: { ...table, rows: sortRows(table.rows, key, d) }, key, dir: d };
}

/** Los parámetros que no son de orden, para armar links que conservan los filtros. */
export function paramsWithout(sp: SP, ...omit: string[]): URLSearchParams {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v && !omit.includes(k)) p.set(k, v);
  return p;
}

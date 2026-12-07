/**
 * Tabla dinámica simple (cubo): agrega filas de "hechos" por una dimensión de fila y, opcionalmente, una de columna.
 * Función pura: recibe filas ya traídas de la base y devuelve la grilla con totales. Sin base de datos ni formato.
 */

export type MeasureKey = "count" | "revenue" | "qty" | "groups" | "avg";

export interface FactRow {
  /** Valor de cada dimensión (ya como texto). Las dimensiones de tiempo usan "yyyy-MM" para ordenar bien. */
  dims: Record<string, string>;
  /** Cuántas filas representa (normalmente 1). */
  count: number;
  /** Importe en centavos (0 si el hecho no tiene importe). */
  revenue: number;
  /** Cantidad en milésimas (0 si no aplica). */
  qty: number;
  /** Identificador de agrupación para "tickets" / "pacientes distintos" (id de la venta, id de la mascota…). */
  group?: string;
}

export interface PivotOptions {
  rowDim: string;
  colDim?: string | null;
  measure: MeasureKey;
  /** Filas visibles antes de juntar el resto en "Otros". */
  maxRows?: number;
  maxCols?: number;
  /** Dimensiones que se ordenan cronológicamente (por su valor) en vez de por total. No se recortan en columnas. */
  chronological?: string[];
  /** Texto para mostrar el valor de una dimensión (ej. "2026-03" → "mar 26"). */
  labelOf?: (dim: string, value: string) => string;
  othersLabel?: string;
}

export interface PivotAxisItem {
  key: string;
  label: string;
  isOthers: boolean;
}

export interface PivotResult {
  rows: PivotAxisItem[];
  cols: PivotAxisItem[];
  /** cells[r][c]; con una sola dimensión hay una única columna "Total" (cols vacío). */
  cells: number[][];
  rowTotals: number[];
  colTotals: number[];
  grand: number;
  /** Mayor valor de las celdas del cuerpo (para el sombreado). */
  max: number;
  hasCols: boolean;
  empty: boolean;
  /** Cuántas filas/columnas distintas se juntaron en "Otros". */
  foldedRows: number;
  foldedCols: number;
}

interface Acc {
  count: number;
  revenue: number;
  qty: number;
  groups: Set<string>;
}

const newAcc = (): Acc => ({ count: 0, revenue: 0, qty: 0, groups: new Set() });

function add(acc: Acc, r: FactRow) {
  acc.count += r.count;
  acc.revenue += r.revenue;
  acc.qty += r.qty;
  if (r.group) acc.groups.add(r.group);
}

export function measureValue(acc: Acc, m: MeasureKey): number {
  switch (m) {
    case "count":
      return acc.count;
    case "revenue":
      return acc.revenue;
    case "qty":
      return acc.qty;
    case "groups":
      return acc.groups.size;
    case "avg":
      return acc.groups.size > 0 ? Math.round(acc.revenue / acc.groups.size) : 0;
  }
}

const OTHERS_KEY = "\u0000others";
const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

function axis(
  rows: FactRow[],
  dim: string,
  measure: MeasureKey,
  max: number,
  chronological: boolean,
): { keep: Set<string>; order: string[]; folded: number } {
  const totals = new Map<string, Acc>();
  for (const r of rows) {
    const k = r.dims[dim] ?? "";
    let a = totals.get(k);
    if (!a) totals.set(k, (a = newAcc()));
    add(a, r);
  }
  const entries = [...totals.entries()].map(([k, a]) => ({ k, v: measureValue(a, measure) }));
  if (chronological) {
    const order = entries.map((e) => e.k).sort((a, b) => a.localeCompare(b));
    return { keep: new Set(order), order, folded: 0 };
  }
  entries.sort((a, b) => b.v - a.v || collator.compare(a.k, b.k));
  const head = entries.slice(0, max);
  const folded = entries.length - head.length;
  const order = head.map((e) => e.k);
  if (folded > 0) order.push(OTHERS_KEY);
  return { keep: new Set(head.map((e) => e.k)), order, folded };
}

export function pivot(rows: FactRow[], opts: PivotOptions): PivotResult {
  const maxRows = opts.maxRows ?? 20;
  const maxCols = opts.maxCols ?? 8;
  const chrono = new Set(opts.chronological ?? []);
  const othersLabel = opts.othersLabel ?? "Otros";
  const colDim = opts.colDim || null;
  const labelOf = (dim: string, v: string) => (v === OTHERS_KEY ? othersLabel : opts.labelOf ? opts.labelOf(dim, v) : v || "Sin dato");

  if (rows.length === 0) {
    return { rows: [], cols: [], cells: [], rowTotals: [], colTotals: [], grand: 0, max: 0, hasCols: !!colDim, empty: true, foldedRows: 0, foldedCols: 0 };
  }

  const rowAxis = axis(rows, opts.rowDim, opts.measure, maxRows, chrono.has(opts.rowDim));
  const colAxis = colDim ? axis(rows, colDim, opts.measure, maxCols, chrono.has(colDim)) : null;

  const rowIndex = new Map(rowAxis.order.map((k, i) => [k, i]));
  const colIndex = colAxis ? new Map(colAxis.order.map((k, i) => [k, i])) : null;
  const nR = rowAxis.order.length;
  const nC = colAxis ? colAxis.order.length : 1;

  const cellAcc: Acc[][] = Array.from({ length: nR }, () => Array.from({ length: nC }, newAcc));
  const rowAcc = Array.from({ length: nR }, newAcc);
  const colAcc = Array.from({ length: nC }, newAcc);
  const grandAcc = newAcc();

  for (const r of rows) {
    const rk = r.dims[opts.rowDim] ?? "";
    const ri = rowIndex.get(rowAxis.keep.has(rk) ? rk : OTHERS_KEY)!;
    let ci = 0;
    if (colAxis && colIndex && colDim) {
      const ck = r.dims[colDim] ?? "";
      ci = colIndex.get(colAxis.keep.has(ck) ? ck : OTHERS_KEY)!;
    }
    add(cellAcc[ri][ci], r);
    add(rowAcc[ri], r);
    add(colAcc[ci], r);
    add(grandAcc, r);
  }

  const m = opts.measure;
  const cells = cellAcc.map((row) => row.map((a) => measureValue(a, m)));
  const body = cells.flat();
  return {
    rows: rowAxis.order.map((k) => ({ key: k, label: labelOf(opts.rowDim, k), isOthers: k === OTHERS_KEY })),
    cols: colAxis && colDim ? colAxis.order.map((k) => ({ key: k, label: labelOf(colDim, k), isOthers: k === OTHERS_KEY })) : [],
    cells,
    rowTotals: rowAcc.map((a) => measureValue(a, m)),
    colTotals: colAcc.map((a) => measureValue(a, m)),
    grand: measureValue(grandAcc, m),
    max: body.length ? Math.max(...body, 0) : 0,
    hasCols: !!colDim,
    empty: false,
    foldedRows: rowAxis.folded,
    foldedCols: colAxis?.folded ?? 0,
  };
}

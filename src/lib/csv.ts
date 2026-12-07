/**
 * CSV para Excel es-AR: separador ";", coma decimal, UTF-8 con BOM y saltos CRLF.
 * Puro (sin base de datos) para poder testearlo.
 */
export const CSV_SEPARATOR = ";";
const BOM = "﻿";

export type CsvValue = string | number | null | undefined;

/** Celdas de texto que Excel interpretaría como fórmula (=, +, -, @) se neutralizan con un apóstrofo. */
function neutralize(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

export function csvEscape(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  let text: string;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    text = String(value).replace(".", ",");
  } else {
    text = neutralize(value);
  }
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Arma el archivo completo: BOM + encabezado + filas, separadas por CRLF. */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvEscape).join(CSV_SEPARATOR));
  return BOM + lines.join("\r\n") + "\r\n";
}

/** Centavos → "1234,5" (número con coma decimal, sin símbolo ni miles: Excel lo toma como número). */
export function csvMoney(cents: number): number {
  return Math.round(cents) / 100;
}

/** "yyyy-MM-dd" → "dd/MM/yyyy". Cualquier otra cosa se deja igual. */
export function csvDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ymd;
}

/** Nombre de archivo seguro: "bitacora-de-visitas-2026-12-06.csv". */
export function csvFilename(base: string, ymd: string): string {
  const slug = base
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "reporte"}-${ymd}.csv`;
}

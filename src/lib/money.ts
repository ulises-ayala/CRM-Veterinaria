/** Dinero en ARS: siempre enteros en centavos. */

const ars = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const arsExact = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "$ 25.000" (sin decimales si es entero; con ",50" si tiene centavos). Usa espacio fino no cortable. */
export function formatARS(cents: number): string {
  const exact = cents % 100 !== 0;
  return (exact ? arsExact : ars).format(cents / 100).replace(/ /g, " ");
}

/** Pesos redondeados, para totales y tableros donde los centavos solo agregan ruido: "$ 5.474.983". */
export function formatARSWhole(cents: number): string {
  return formatARS(Math.round(cents / 100) * 100);
}

/** Versión compacta para ejes: "$ 1,2 M", "$ 25 mil". */
export function formatARSCompact(cents: number): string {
  const v = Math.abs(cents / 100);
  const sign = cents < 0 ? "-" : "";
  const fmt = (n: number, digits = 1) => n.toLocaleString("es-AR", { maximumFractionDigits: digits });
  if (v >= 1_000_000) return `${sign}$ ${fmt(v / 1_000_000)} M`;
  if (v >= 10_000) return `${sign}$ ${fmt(v / 1000, 0)} mil`;
  if (v >= 1000) return `${sign}$ ${fmt(v / 1000)} mil`;
  return `${sign}$ ${fmt(v, 0)}`;
}

/**
 * Convierte lo que escribe una persona a centavos. Acepta "25000", "25.000", "25.000,50", "$ 25.000", "25000,5".
 * Un solo separador seguido de exactamente 3 dígitos se toma como miles ("25.000"); con 1-2 dígitos, como decimales.
 * Devuelve null si no es un monto válido.
 */
export function parseAmountToCents(input: string): number | null {
  const s = input.replace(/[$\s ]/g, "");
  if (!s || !/^\d[\d.,]*$/.test(s)) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let intPart: string;
  let decPart = "";
  if (lastComma >= 0 && lastDot >= 0) {
    // El último separador es el decimal; el otro es de miles.
    const decIdx = Math.max(lastComma, lastDot);
    intPart = s.slice(0, decIdx);
    decPart = s.slice(decIdx + 1);
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? "," : ".";
    const parts = s.split(sep);
    const last = parts[parts.length - 1];
    if (parts.length > 2) {
      // varios iguales: miles ("1.250.000")
      if (last.length !== 3) return null;
      intPart = parts.join("");
    } else if (sep === "," || last.length !== 3) {
      intPart = parts[0];
      decPart = last;
    } else {
      intPart = parts.join(""); // "25.000"
    }
  } else {
    intPart = s;
  }
  intPart = intPart.replace(/[.,]/g, "");
  if (!/^\d+$/.test(intPart) || (decPart && !/^\d{1,2}$/.test(decPart))) return null;
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

/** Centavos → texto editable ("25.000" o "25.000,50"). */
export function centsToInput(cents: number): string {
  const whole = Math.floor(cents / 100).toLocaleString("es-AR");
  const dec = cents % 100;
  return dec ? `${whole},${String(dec).padStart(2, "0")}` : whole;
}

/** Variación porcentual entera respecto de un período anterior. null si no hay base. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

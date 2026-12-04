/**
 * Fecha de nacimiento aproximada a partir de una edad ("3 años y 2 meses").
 * `today` es una fecha de calendario (mediodía UTC). Devuelve mediodía UTC.
 */
export function birthDateFromAge(today: Date, years: number, months: number): Date {
  const totalMonths = Math.max(0, Math.floor(years)) * 12 + Math.max(0, Math.floor(months));
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth() - totalMonths;
  const targetYear = y + Math.floor(m / 12);
  const targetMonth = ((m % 12) + 12) % 12;
  // no desbordar al mes siguiente (ej. 31 → febrero)
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0, 12)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(today.getUTCDate(), lastDay), 12));
}


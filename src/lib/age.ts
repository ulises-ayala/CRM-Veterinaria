/** Edad legible: "3 años y 2 meses", "5 meses", "2 semanas". Usa fechas de calendario (UTC). */
export function ageParts(birth: Date, now: Date = new Date()) {
  let years = now.getUTCFullYear() - birth.getUTCFullYear();
  let months = now.getUTCMonth() - birth.getUTCMonth();
  if (now.getUTCDate() < birth.getUTCDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const days = Math.max(0, Math.floor((now.getTime() - birth.getTime()) / 86_400_000));
  return { years: Math.max(0, years), months, days };
}

export function ageLabel(birth: Date | null | undefined, now: Date = new Date()): string | null {
  if (!birth) return null;
  const { years, months, days } = ageParts(birth, now);
  if (years === 0 && months === 0) {
    const weeks = Math.floor(days / 7);
    if (weeks <= 0) return days <= 1 ? "recién nacido" : `${days} días`;
    return weeks === 1 ? "1 semana" : `${weeks} semanas`;
  }
  const y = years === 1 ? "1 año" : `${years} años`;
  const m = months === 1 ? "1 mes" : `${months} meses`;
  if (years === 0) return m;
  if (months === 0) return y;
  return `${y} y ${m}`;
}

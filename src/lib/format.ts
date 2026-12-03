export function fullName(o: { firstName: string; lastName: string }) {
  return `${o.firstName} ${o.lastName}`.trim();
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Normaliza un teléfono argentino para wa.me (solo dígitos, con 54 9 si es móvil local). */
export function whatsappNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("54")) {
    if (digits.startsWith("549")) return digits;
    return "549" + digits.slice(2).replace(/^0/, "");
  }
  digits = digits.replace(/^0/, "").replace(/^(\d{2,4})15/, "$1");
  return "549" + digits;
}

export function whatsappLink(phone: string | null | undefined, message: string): string | null {
  const n = whatsappNumber(phone);
  if (!n) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(message)}`;
}

export function formatWeight(kg: number) {
  return `${kg.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
}

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function plural(n: number, one: string, many: string) {
  return n === 1 ? `1 ${one}` : `${n} ${many}`;
}

/** Contraste: elige texto blanco u oscuro sobre un color hex. */
export function readableOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const lin = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  // Elige el texto con MAYOR contraste (blanco vs tinta azul noche): con celestes luminosos gana la tinta.
  const DARK_L = 0.0143; // luminancia de #0f2230
  const onWhite = 1.05 / (L + 0.05);
  const onDark = (L + 0.05) / (DARK_L + 0.05);
  return onDark > onWhite ? "#0f2230" : "#ffffff";
}

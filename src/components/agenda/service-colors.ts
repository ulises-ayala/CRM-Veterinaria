import type { ServiceColor } from "@/lib/constants";

/** Color de un tipo de servicio → clases (literales, para que Tailwind las vea). */
export const SERVICE_DOT: Record<ServiceColor, string> = {
  brand: "bg-brand",
  apricot: "bg-apricot",
  ok: "bg-ok",
  info: "bg-info",
  warn: "bg-warn",
  danger: "bg-danger",
  slate: "bg-ink-3",
};

export function serviceDot(color: string | null | undefined): string {
  return SERVICE_DOT[(color ?? "slate") as ServiceColor] ?? SERVICE_DOT.slate;
}

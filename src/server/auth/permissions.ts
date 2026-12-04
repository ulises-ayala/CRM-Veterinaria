import type { Role } from "@/lib/constants";

export type Permission = "delete" | "configure" | "finance";

/**
 * ADMIN: todo. VET: todo menos configuración y análisis financiero. RECEPTION: todo menos borrar, configuración y análisis financiero.
 * "finance" = vista Análisis de Cobros (los movimientos los ven y cargan todos).
 */
export function can(role: string, permission: Permission): boolean {
  const r = role as Role;
  if (r === "ADMIN") return true;
  if (r === "VET") return permission !== "configure" && permission !== "finance";
  return false;
}

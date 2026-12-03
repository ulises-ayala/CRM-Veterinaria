import type { Role } from "@/lib/constants";

export type Permission = "delete" | "configure";

/** ADMIN: todo. VET: todo menos configuración. RECEPTION: todo menos borrar y configuración. */
export function can(role: string, permission: Permission): boolean {
  const r = role as Role;
  if (r === "ADMIN") return true;
  if (r === "VET") return permission !== "configure";
  return false;
}

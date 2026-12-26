import type { Role } from "@/lib/constants";

export type Permission =
  | "delete"
  | "configure"
  | "finance"
  /** Ver catálogo y stock (sin costos). */
  | "inventory_view"
  /** Alta/edición de catálogo, proveedores, compras y ajustes de stock; ver costos, márgenes y stock valorizado. */
  | "inventory"
  /** Anular una venta (devuelve stock y cobros). */
  | "void_sale"
  /** Estadísticas, reportes y análisis (ADMIN y VET). Lo que muestra plata además pide "finance". */
  | "reports"
  /** Emitir recetas (ADMIN y VET). */
  | "prescribe";

const ADMIN_ONLY: Permission[] = ["configure", "finance", "inventory", "void_sale"];

/**
 * ADMIN: todo. VET: todo menos configuración, análisis financiero, gestión de inventario/compras y anular ventas
 * (sí ve catálogo y stock). RECEPTION: además no borra, no receta, no ve inventario ni estadísticas (vende desde el POS, que le muestra el stock).
 * "finance" = vista Análisis de Cobros (los movimientos los ven y cargan todos).
 */
export function can(role: string, permission: Permission): boolean {
  const r = role as Role;
  if (r === "ADMIN") return true;
  if (ADMIN_ONLY.includes(permission)) return false;
  if (r === "VET") return true;
  return permission !== "delete" && permission !== "inventory_view" && permission !== "reports" && permission !== "prescribe";
}

/** Descuento manual máximo (en %, renglones + global) que cada rol puede aplicar en una venta. */
export function maxDiscountPct(role: string): number {
  if (role === "ADMIN") return 100;
  if (role === "VET") return 20;
  return 15;
}

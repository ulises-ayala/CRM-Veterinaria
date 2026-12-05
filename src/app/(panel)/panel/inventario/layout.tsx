import { notFound } from "next/navigation";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";

/** Todo Inventario exige `inventory_view` (ADMIN y VET). Compras y proveedores piden además `inventory`. */
export default async function InventoryLayout({ children }: { children: React.ReactNode }) {
  try {
    await requirePermission("inventory_view");
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  return <>{children}</>;
}

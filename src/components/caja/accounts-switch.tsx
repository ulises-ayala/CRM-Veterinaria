import Link from "next/link";
import { chipClass } from "@/components/ui/chip-class";

/** Clientes (a cobrar) / Proveedores (a pagar). Proveedores es solo de la administración. */
export function AccountsSwitch({ active, canFinance }: { active: "clientes" | "proveedores"; canFinance: boolean }) {
  if (!canFinance) return null;
  return (
    <div role="group" aria-label="Tipo de cuenta" className="mb-6 flex gap-1.5">
      <Link href="/panel/caja/cuentas" aria-current={active === "clientes" ? "page" : undefined} className={chipClass(active === "clientes", "h-10 sm:h-9")}>Clientes · a cobrar</Link>
      <Link href="/panel/caja/cuentas/proveedores" aria-current={active === "proveedores" ? "page" : undefined} className={chipClass(active === "proveedores", "h-10 sm:h-9")}>Proveedores · a pagar</Link>
    </div>
  );
}

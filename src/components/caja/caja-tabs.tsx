"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tabClass } from "@/components/charts/panel-kit";

const TABS = [
  { href: "/panel/caja", label: "Resumen", match: (p: string) => p === "/panel/caja", finance: true },
  { href: "/panel/cobros", label: "Ingresos", match: (p: string) => p.startsWith("/panel/cobros"), finance: false },
  { href: "/panel/caja/egresos", label: "Egresos", match: (p: string) => p.startsWith("/panel/caja/egresos"), finance: false },
  { href: "/panel/caja/cuentas", label: "Cuentas corrientes", match: (p: string) => p.startsWith("/panel/caja/cuentas"), finance: false },
  { href: "/panel/caja/diaria", label: "Caja diaria", match: (p: string) => p.startsWith("/panel/caja/diaria"), finance: false },
] as const;

/** Navegación de la sección Caja. "Resumen" (posición económica) es solo de la administración. */
export function CajaTabs({ canFinance }: { canFinance: boolean }) {
  const path = usePathname();
  const tabs = TABS.filter((t) => canFinance || !t.finance);
  const active = tabs.find((t) => t.match(path));
  return (
    <nav aria-label="Caja" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-0.5 rounded-full border border-edge bg-white/45 p-1">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active?.href === t.href ? "page" : undefined}
            className={tabClass(active?.href === t.href)}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

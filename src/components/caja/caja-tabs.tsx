"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";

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
      <div className="inline-flex gap-0.5 rounded-full bg-sunken p-1">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active?.href === t.href ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97] sm:px-4",
              active?.href === t.href ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

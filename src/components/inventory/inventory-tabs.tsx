"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";

const TABS = [
  { href: "/panel/inventario", label: "Catálogo", exact: true, manage: false },
  { href: "/panel/inventario/stock", label: "Stock", manage: false },
  { href: "/panel/inventario/compras", label: "Compras", manage: true },
  { href: "/panel/inventario/proveedores", label: "Proveedores", manage: true },
] as const;

export function InventoryTabs({ canManage }: { canManage: boolean }) {
  const path = usePathname();
  const tabs = TABS.filter((t) => canManage || !t.manage);
  const active = tabs.find((t) => ("exact" in t && t.exact ? path === t.href || path.startsWith("/panel/inventario/productos") : path.startsWith(t.href)));
  return (
    <nav aria-label="Inventario" className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-0.5 rounded-full bg-sunken p-1">
        {tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active?.href === t.href ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition-[background-color,color,transform] sm:px-4 duration-150 ease-snap active:scale-[0.97]",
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

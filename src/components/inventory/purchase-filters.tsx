"use client";

import { Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { chipClass } from "@/components/ui/chip-class";
import { PeriodBar, useUrlFilters } from "@/components/sales/period-bar";
import type { PeriodPreset } from "@/lib/periods";

export function PurchaseFilters({ preset, from, to, today, supplierId, debt, suppliers }: { preset: PeriodPreset; from: string; to: string; today: string; supplierId: string; debt: boolean; suppliers: { id: string; name: string }[] }) {
  const { update, pending } = useUrlFilters();
  return (
    <div className="mb-6 space-y-3" aria-busy={pending}>
      <PeriodBar preset={preset} from={from} to={to} today={today} pending={pending} />
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_240px_auto]">
        <SearchInput placeholder="Buscar por factura, proveedor o producto…" />
        <Select aria-label="Proveedor" value={supplierId} onChange={(e) => update({ proveedor: e.target.value || null })} className="h-11">
          <option value="">Todos los proveedores</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <button type="button" aria-pressed={debt} onClick={() => update({ deuda: debt ? null : "1" })} className={chipClass(debt, "h-11")}>Con deuda</button>
      </div>
    </div>
  );
}

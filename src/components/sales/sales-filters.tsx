"use client";

import { Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import type { PeriodPreset } from "@/lib/periods";
import { PeriodBar, useUrlFilters } from "./period-bar";

export function SalesFilters({ preset, from, to, today, status, sellerId, staff }: { preset: PeriodPreset; from: string; to: string; today: string; status: string; sellerId: string; staff: { id: string; name: string }[] }) {
  const { update, pending } = useUrlFilters();
  return (
    <div className="mb-7 space-y-3" aria-busy={pending}>
      <PeriodBar preset={preset} from={from} to={to} today={today} pending={pending} />
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_190px_210px]">
        <SearchInput placeholder="Buscar por N°, cliente, mascota o producto…" />
        <Select aria-label="Estado" value={status} onChange={(e) => update({ estado: e.target.value || null })} className="h-11">
          <option value="">Todas</option>
          <option value="saldo">Con saldo a cuenta</option>
          <option value="anuladas">Anuladas</option>
        </Select>
        <Select aria-label="Vendedor" value={sellerId} onChange={(e) => update({ vendedor: e.target.value || null })} className="h-11">
          <option value="">Todos los vendedores</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </div>
    </div>
  );
}

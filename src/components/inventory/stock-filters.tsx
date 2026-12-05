"use client";

import { Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { chipClass } from "@/components/ui/chip-class";
import { STOCK_MOVEMENT_LABEL, STOCK_MOVEMENT_TYPES } from "@/lib/constants";
import { useUrlFilters } from "@/components/sales/period-bar";

export function StockFilters({ view, filter, type }: { view: "existencias" | "movimientos"; filter: string; type: string }) {
  const { update, pending } = useUrlFilters();
  return (
    <div className="mb-5 space-y-3" aria-busy={pending}>
      <div className="inline-flex gap-0.5 rounded-full bg-sunken p-1" role="group" aria-label="Vista de stock">
        {(["existencias", "movimientos"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => update({ vista: v === "existencias" ? null : v, filtro: null, tipo: null })}
            className={`inline-flex h-8 items-center rounded-full px-4 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97] ${view === v ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:text-ink"}`}
          >
            {v === "existencias" ? "Existencias" : "Movimientos"}
          </button>
        ))}
      </div>
      {view === "existencias" ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput placeholder="Buscar producto o código…" className="w-full sm:w-80" />
          {([["bajo", "Stock bajo"], ["sin", "Sin stock"]] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => update({ filtro: filter === k ? null : k })} className={chipClass(filter === k, "h-9")}>{label}</button>
          ))}
        </div>
      ) : (
        <Select aria-label="Tipo de movimiento" value={type} onChange={(e) => update({ tipo: e.target.value || null })} className="h-11 w-full sm:w-64">
          <option value="">Todos los movimientos</option>
          {STOCK_MOVEMENT_TYPES.map((t) => <option key={t} value={t}>{STOCK_MOVEMENT_LABEL[t]}</option>)}
        </Select>
      )}
    </div>
  );
}

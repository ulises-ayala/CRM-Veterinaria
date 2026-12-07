"use client";

import { Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { chipClass } from "@/components/ui/chip-class";
import { useUrlFilters } from "@/components/sales/period-bar";

export function CatalogFilters({ kind, categoryId, status, low, categories }: { kind: string; categoryId: string; status: string; low: boolean; categories: { id: string; name: string }[] }) {
  const { update, pending } = useUrlFilters();
  return (
    <div className="mb-5 space-y-3" aria-busy={pending}>
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_150px_190px_150px]">
        <SearchInput placeholder="Buscar por nombre, código o código de barras…" />
        <Select aria-label="Tipo" value={kind} onChange={(e) => update({ tipo: e.target.value || null })} className="h-11">
          <option value="">Todo</option>
          <option value="PRODUCT">Productos</option>
          <option value="SERVICE">Servicios</option>
        </Select>
        <Select aria-label="Rubro" value={categoryId} onChange={(e) => update({ rubro: e.target.value || null })} className="h-11">
          <option value="">Todos los rubros</option>
          <option value="none">Sin rubro</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select aria-label="Estado" value={status} onChange={(e) => update({ estado: e.target.value || null })} className="h-11">
          <option value="">Activos</option>
          <option value="inactive">Inactivos</option>
          <option value="all">Todos</option>
        </Select>
      </div>
      <div className="flex gap-1.5">
        <button type="button" aria-pressed={low} onClick={() => update({ filtro: low ? null : "bajo" })} className={chipClass(low, "h-10 sm:h-9")}>
          Stock bajo
        </button>
      </div>
    </div>
  );
}

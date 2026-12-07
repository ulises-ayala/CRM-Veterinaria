"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Input, Select } from "@/components/ui/field";
import { SearchInput } from "@/components/ui/search-input";
import { chipClass } from "@/components/ui/chip-class";
import {
  PAYMENT_CATEGORIES,
  PAYMENT_CATEGORY_LABEL,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
} from "@/lib/constants";
import { PERIOD_LABEL, PERIOD_PRESETS, type PeriodPreset } from "@/lib/periods";

const DEFAULT_PRESET: PeriodPreset = "month";

/**
 * Filtros de Cobros, todos en la URL (?periodo, ?desde, ?hasta, ?categoria, ?medio, ?q) para que
 * se puedan compartir y sobrevivan al recargar. En Análisis solo se muestra el período.
 */
export function FinanceFilters({
  preset,
  from,
  to,
  today,
  full,
  category,
  method,
  defaultPreset = DEFAULT_PRESET,
}: {
  preset: PeriodPreset;
  from: string;
  to: string;
  today: string;
  /** Movimientos: suma búsqueda, categoría y medio. */
  full: boolean;
  category: string;
  method: string;
  /** Período que se muestra cuando la URL no trae ?periodo (no se escribe en la URL). */
  defaultPreset?: PeriodPreset;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }

  function setPreset(p: PeriodPreset) {
    update({
      periodo: p === defaultPreset ? null : p,
      desde: p === "custom" ? from : null,
      hasta: p === "custom" ? to : null,
    });
  }

  return (
    <div className="mb-6 space-y-3" aria-busy={pending}>
      <div className="flex items-center gap-2">
        <div role="group" aria-label="Período" className="-mx-4 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {PERIOD_PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={preset === p} onClick={() => setPreset(p)} className={chipClass(preset === p, "h-10 shrink-0 sm:h-9")}>
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        {pending && <Loader2 className="size-4 shrink-0 animate-spin text-ink-3" aria-label="Actualizando" strokeWidth={1.75} />}
      </div>

      {preset === "custom" && (
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
            Desde
            <Input type="date" value={from} max={to || today} onChange={(e) => e.target.value && update({ periodo: "custom", desde: e.target.value, hasta: to })} className="tnum w-[150px]" />
          </label>
          <label className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
            Hasta
            <Input type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && update({ periodo: "custom", desde: from, hasta: e.target.value })} className="tnum w-[150px]" />
          </label>
        </div>
      )}

      {full && (
        <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_200px_200px]">
          <SearchInput placeholder="Buscar por dueño, mascota o descripción…" />
          <Select aria-label="Categoría" value={category} onChange={(e) => update({ categoria: e.target.value || null })} className="h-11">
            <option value="">Todas las categorías</option>
            {PAYMENT_CATEGORIES.map((c) => <option key={c} value={c}>{PAYMENT_CATEGORY_LABEL[c]}</option>)}
          </Select>
          <Select aria-label="Medio de pago" value={method} onChange={(e) => update({ medio: e.target.value || null })} className="h-11">
            <option value="">Todos los medios</option>
            {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABEL[m]}</option>)}
          </Select>
        </div>
      )}
    </div>
  );
}

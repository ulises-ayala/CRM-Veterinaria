"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/field";
import { chipClass } from "@/components/ui/chip-class";
import { PERIOD_LABEL, PERIOD_PRESETS, type PeriodPreset } from "@/lib/periods";

/** Estado de filtros en la URL (se comparte y sobrevive al recargar). `update` mezcla cambios y navega sin scroll. */
export function useUrlFilters() {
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
  return { update, pending };
}

/** Chips de período (Hoy, Esta semana, Este mes…) con rango personalizado. */
export function PeriodBar({ preset, from, to, today, defaultPreset = "month", pending }: { preset: PeriodPreset; from: string; to: string; today: string; defaultPreset?: PeriodPreset; pending?: boolean }) {
  const { update, pending: p2 } = useUrlFilters();
  function setPreset(p: PeriodPreset) {
    update({ periodo: p === defaultPreset ? null : p, desde: p === "custom" ? from : null, hasta: p === "custom" ? to : null });
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div role="group" aria-label="Período" className="-mx-4 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {PERIOD_PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={preset === p} onClick={() => setPreset(p)} className={chipClass(preset === p, "h-10 shrink-0 sm:h-9")}>
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        {(pending || p2) && <Loader2 className="size-4 shrink-0 animate-spin text-ink-3" aria-label="Actualizando" strokeWidth={1.75} />}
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
    </div>
  );
}

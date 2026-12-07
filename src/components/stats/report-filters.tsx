"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Select } from "@/components/ui/field";
import { chipClass } from "@/components/ui/chip-class";
import { EVENT_CATEGORIES, EVENT_CATEGORY_LABEL } from "@/lib/constants";
import { INACTIVITY_MONTHS, OVERDUE_CATEGORIES, RUBRO_GROUPINGS, RUBRO_GROUPING_LABEL, type ReportKey, type ReportParams } from "@/lib/reports";

/** Filtros propios de cada reporte, todos en la URL (los mismos los usan la impresión y el CSV). */
export function ReportFilters({
  report,
  params,
  eventTypes,
  professionals,
}: {
  report: ReportKey;
  params: Pick<ReportParams, "categoria" | "tipo" | "profesional" | "meses" | "agrupar">;
  eventTypes: { id: string; name: string; category: string }[];
  professionals: { id: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }

  const types = params.categoria ? eventTypes.filter((t) => t.category === params.categoria) : eventTypes;
  const categories = report === "vencidos" ? OVERDUE_CATEGORIES : EVENT_CATEGORIES;

  if (report === "deuda") return null;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2.5" aria-busy={pending}>
      {report === "sin-actividad" && (
        <div role="group" aria-label="Sin actividad desde hace" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[13px] font-medium text-ink-2">Sin actividad hace más de</span>
          {INACTIVITY_MONTHS.map((m) => (
            <button key={m} type="button" aria-pressed={params.meses === m} onClick={() => update({ meses: m === 6 ? null : String(m) })} className={chipClass(params.meses === m, "h-10 sm:h-9")}>
              {m} meses
            </button>
          ))}
        </div>
      )}
      {report === "rubros" && (
        <div role="group" aria-label="Agrupar" className="flex flex-wrap items-center gap-1.5">
          {RUBRO_GROUPINGS.map((g) => (
            <button key={g} type="button" aria-pressed={params.agrupar === g} onClick={() => update({ agrupar: g === "rubro" ? null : g })} className={chipClass(params.agrupar === g, "h-10 sm:h-9")}>
              {RUBRO_GROUPING_LABEL[g]}
            </button>
          ))}
        </div>
      )}
      {(report === "bitacora" || report === "vencidos") && (
        <div className="w-full sm:w-52">
          <Select aria-label="Categoría" value={params.categoria} onChange={(e) => update({ categoria: e.target.value || null, tipo: null })} className="h-10">
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c} value={c}>{EVENT_CATEGORY_LABEL[c as keyof typeof EVENT_CATEGORY_LABEL] ?? "Otros"}</option>
            ))}
          </Select>
        </div>
      )}
      {report === "bitacora" && (
        <>
          <div className="w-full sm:w-56">
            <Select aria-label="Tipo de atención" value={params.tipo} onChange={(e) => update({ tipo: e.target.value || null })} className="h-10">
              <option value="">Todos los tipos</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
          <div className="w-full sm:w-52">
            <Select aria-label="Profesional" value={params.profesional} onChange={(e) => update({ profesional: e.target.value || null })} className="h-10">
              <option value="">Todos los profesionales</option>
              {professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
        </>
      )}
      {pending && <Loader2 className="size-4 shrink-0 animate-spin text-ink-3" aria-label="Actualizando" strokeWidth={1.75} />}
    </div>
  );
}

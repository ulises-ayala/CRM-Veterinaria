"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Label, Select } from "@/components/ui/field";
import { chipClass } from "@/components/ui/chip-class";
import { CUBE, CUBE_FACTS, type CubeConfig, type CubeFact } from "@/lib/cube";

/** Armador del cubo: hecho, fila, columna y medida. Todo vive en la URL, así que el análisis se comparte con un link. */
export function CubeBuilder({ config, facts }: { config: CubeConfig; facts: CubeFact[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, startTransition] = React.useTransition();
  const def = CUBE[config.fact];

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }

  return (
    <div className="glass mb-3 space-y-4 rounded-card p-5 sm:p-6" aria-busy={pending}>
      <div role="group" aria-label="Qué querés analizar" className="flex flex-wrap items-center gap-1.5">
        {CUBE_FACTS.filter((f) => facts.includes(f)).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={config.fact === f}
            onClick={() => update({ hecho: f, fila: null, col: null, medida: null })}
            className={chipClass(config.fact === f, "h-10 sm:h-9")}
          >
            {CUBE[f].label}
          </button>
        ))}
        {pending && <Loader2 className="ml-1 size-4 animate-spin text-ink-3" aria-label="Actualizando" strokeWidth={1.75} />}
      </div>
      <p className="text-[13px] text-ink-3">{def.description}</p>
      <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="cube-row">Filas</Label>
          <Select id="cube-row" value={config.rowDim} onChange={(e) => update({ hecho: config.fact, fila: e.target.value })}>
            {def.dimensions.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="cube-col">Columnas</Label>
          <Select id="cube-col" value={config.colDim ?? "ninguna"} onChange={(e) => update({ hecho: config.fact, col: e.target.value })}>
            <option value="ninguna">Sin columnas</option>
            {def.dimensions.filter((d) => d.key !== config.rowDim).map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="cube-measure">Medida</Label>
          <Select id="cube-measure" value={config.measure} onChange={(e) => update({ hecho: config.fact, medida: e.target.value })}>
            {def.measures.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </Select>
        </div>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { Scale } from "lucide-react";
import { AreaChart, type AreaDatum } from "@/components/charts/area-chart";
import { DeltaChip } from "@/components/charts/delta-chip";
import { niceRange } from "@/lib/charts";

export interface WeightPoint {
  date: string; // ISO
  label: string; // dd/MM/yyyy
  kg: number;
  note?: string | null;
}

const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: Math.abs(n) < 1 ? 3 : 2 });
const kg = (n: number) => `${fmt(n)} kg`;
const signed = (n: number) => `${n > 0 ? "+" : "−"}${fmt(Math.abs(n))} kg`;
const DAY = 86_400_000;

function axisLabel(iso: string, longSpan: boolean) {
  const d = new Date(iso);
  const s = longSpan
    ? d.toLocaleDateString("es-AR", { month: "short", year: "2-digit", timeZone: "UTC" })
    : d.toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });
  const base = s.replace(/\./g, "").replace(" de ", " ");
  const clean = longSpan ? base.replace(/ (\d{2})$/, " ’$1") : base;
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/** Una diferencia menor al 0,5% del peso se considera "sin cambios" (sirve igual para un ave de 20 g que para un perro de 35 kg). */
const flatEps = (ref: number) => Math.max(0.0005, Math.abs(ref) * 0.005);

function Change({ delta, suffix, refKg }: { delta: number; suffix: string; refKg: number }) {
  const flat = Math.abs(delta) < flatEps(refKg);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <DeltaChip direction={flat ? "flat" : delta > 0 ? "up" : "down"}>{flat ? "Sin cambios" : signed(delta)}</DeltaChip>
      <span className="text-[12.5px] text-ink-3">{suffix}</span>
    </span>
  );
}

/**
 * Evolución del peso: cifra actual, cambios (en tonos de marca: subir o bajar de peso no es bueno ni malo
 * por sí solo), curva con hover/teclado y rango del período. Una sola mascota con un solo pesaje también se ve bien.
 */
export function WeightChart({ points, showRange = true }: { points: WeightPoint[]; showRange?: boolean }) {
  const n = points.length;
  const stats = React.useMemo(() => {
    const last = points[n - 1];
    const prev = n > 1 ? points[n - 2] : null;
    const first = points[0];
    const values = points.map((p) => p.kg);
    const minV = Math.min(...values);
    const maxV = Math.max(...values);
    const times = points.map((p) => new Date(p.date).getTime());
    const longSpan = (times[n - 1] - times[0]) / DAY >= 150;
    const range = n === 1 ? niceRange(minV * 0.7, maxV * 1.3) : niceRange(minV, maxV);
    const data: AreaDatum[] = points.map((p, i) => ({ x: times[i], y: p.kg, xLabel: axisLabel(p.date, longSpan) }));
    const minP = points.find((p) => p.kg === minV)!;
    const maxP = points.find((p) => p.kg === maxV)!;
    return { last, prev, first, minV, maxV, minP, maxP, range, data };
  }, [points, n]);

  const { last, prev, first, range } = stats;
  const axisFmt = (v: number) => v.toLocaleString("es-AR", { maximumFractionDigits: range.max < 1 ? 3 : 2 });
  const hasNote = points.some((p) => p.note);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <p className="tnum font-display text-[36px] font-bold leading-none tracking-[-0.035em]">
            {fmt(last.kg)}
            <span className="ml-1.5 text-[17px] font-semibold tracking-normal text-ink-3">kg</span>
          </p>
          <p className="tnum mt-1.5 text-[12.5px] text-ink-3">{n === 1 ? "Único pesaje" : "Último pesaje"} · {last.label}</p>
        </div>
        {prev && <Change delta={last.kg - prev.kg} refKg={last.kg} suffix="vs. anterior" />}
      </div>

      <div className="mt-4">
        <AreaChart
          data={stats.data}
          yMin={range.min}
          yMax={range.max}
          yTicks={range.ticks}
          formatY={axisFmt}
          height={206}
          padLeft={Math.max(...range.ticks.map((t) => axisFmt(t).length)) * 6.6 + 16}
          markers="all"
          callout={{ index: n - 1, label: kg(last.kg) }}
          tooltipHeight={hasNote ? 112 : 84}
          ariaLabel={`Evolución del peso: ${n === 1 ? "1 registro" : `${n} registros`}, de ${kg(first.kg)} a ${kg(last.kg)}. Usá las flechas para recorrer los pesajes.`}
          describe={(i) => {
            const p = points[i];
            const before = points[i - 1];
            return `${p.label}: ${kg(p.kg)}${before ? `, ${Math.abs(p.kg - before.kg) < flatEps(p.kg) ? "sin cambios" : signed(p.kg - before.kg)} respecto del anterior` : ""}${p.note ? `. ${p.note}` : ""}`;
          }}
          tooltip={(i) => {
            const p = points[i];
            const before = points[i - 1];
            const d = before ? p.kg - before.kg : null;
            return (
              <>
                <p className="tnum text-[12px] text-ink-3">{p.label}</p>
                <p className="tnum mt-0.5 font-display text-[20px] font-bold leading-tight tracking-[-0.02em]">{kg(p.kg)}</p>
                <p className="tnum mt-0.5 text-[12px] text-ink-2">
                  {d === null ? "Primer registro" : Math.abs(d) < flatEps(p.kg) ? "Sin cambios vs. anterior" : `${signed(d)} vs. anterior`}
                </p>
                {p.note && <p className="mt-1 line-clamp-2 border-t border-line pt-1 text-[12px] leading-snug text-ink-2">{p.note}</p>}
              </>
            );
          }}
        />
      </div>

      {n === 1 ? (
        <p className="mt-3 flex items-start gap-2.5 rounded-control bg-sunken px-3.5 py-3 text-[13px] leading-snug text-ink-2">
          <Scale className="mt-px size-4 shrink-0 text-ink-3" aria-hidden />
          Con el próximo pesaje vas a ver cómo evoluciona la curva.
        </p>
      ) : (
        showRange && (
          <dl className="mt-4 grid grid-cols-3 divide-x divide-line border-t border-line pt-3 text-left">
            <div className="pr-3">
              <dt className="text-[12px] text-ink-3">Desde el primero</dt>
              <dd className="tnum mt-1 text-[15px] font-semibold">
                {Math.abs(last.kg - first.kg) < flatEps(last.kg) ? "Igual" : signed(last.kg - first.kg)}
              </dd>
              <dd className="tnum text-[11.5px] text-ink-3">{first.label}</dd>
            </div>
            <div className="px-3">
              <dt className="text-[12px] text-ink-3">Mínimo</dt>
              <dd className="tnum mt-1 text-[15px] font-semibold">{kg(stats.minV)}</dd>
              <dd className="tnum text-[11.5px] text-ink-3">{stats.minP.label}</dd>
            </div>
            <div className="pl-3">
              <dt className="text-[12px] text-ink-3">Máximo</dt>
              <dd className="tnum mt-1 text-[15px] font-semibold">{kg(stats.maxV)}</dd>
              <dd className="tnum text-[11.5px] text-ink-3">{stats.maxP.label}</dd>
            </div>
          </dl>
        )
      )}
    </div>
  );
}

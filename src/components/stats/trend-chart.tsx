"use client";

import * as React from "react";
import { AreaChart, type AreaDatum } from "@/components/charts/area-chart";
import { niceTicks } from "@/lib/charts";

export interface TrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  value: number;
}

/**
 * Evolución mensual de UNA medida (área de marca, tooltip, flechas y tabla equivalente).
 * Dos medidas con distinta escala van en dos gráficos, nunca en uno con doble eje.
 */
export function TrendChart({ title, points, one, many }: { title: string; points: TrendPoint[]; one: string; many: string }) {
  const stats = React.useMemo(() => {
    const max = Math.max(...points.map((p) => p.value), 0);
    const total = points.reduce((n, p) => n + p.value, 0);
    const peak = max > 0 ? points.findIndex((p) => p.value === max) : -1;
    const { ticks, max: top } = niceTicks(Math.max(max, 3), 3);
    const data: AreaDatum[] = points.map((p, i) => ({ x: i, y: p.value, xLabel: p.label }));
    return { max, total, peak, ticks, top, data };
  }, [points]);
  const noun = (n: number) => (n === 1 ? `1 ${one}` : `${n.toLocaleString("es-AR")} ${many}`);
  const summary = `${title}: ${noun(stats.total)} en los últimos ${points.length} meses.`;

  return (
    <figure className="m-0 min-w-0">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[20px] font-medium leading-tight tracking-[-0.02em]">{title}</span>
        <span className="tnum text-[13px] text-ink-3">{noun(stats.total)} en 12 meses</span>
      </figcaption>
      <AreaChart
        data={stats.data}
        yMin={0}
        yMax={stats.top}
        yTicks={stats.ticks}
        formatY={(v) => v.toLocaleString("es-AR")}
        height={190}
        padLeft={34}
        markers="none"
        callout={stats.peak >= 0 ? { index: stats.peak, label: String(stats.max) } : null}
        tooltipWidth={160}
        tooltipHeight={64}
        tooltipTone="night"
        ariaLabel={`${summary} Usá las flechas para recorrer cada mes.`}
        describe={(i) => `${points[i].fullLabel}: ${noun(points[i].value)}`}
        tooltip={(i) => (
          <>
            <p className="text-[12px] text-night-fg-2 first-letter:uppercase">{points[i].fullLabel}</p>
            <p className="display-num mt-1 text-[20px]">{noun(points[i].value)}</p>
          </>
        )}
      />
      <details className="group mt-3 border-t border-line pt-3">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-[13px] font-medium text-ink-2 transition-colors hover:text-ink sm:min-h-0 [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-line-strong underline-offset-4 group-open:no-underline">Ver como tabla</span>
        </summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-control border border-line bg-white/40">
          <table className="w-full text-left text-[13.5px]">
            <caption className="sr-only">{summary}</caption>
            <thead className="sticky top-0 bg-surface-solid text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
              <tr>
                <th scope="col" className="px-3 py-2">Mes</th>
                <th scope="col" className="px-3 py-2 text-right">{many}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map((p) => (
                <tr key={p.key}>
                  <th scope="row" className="px-3 py-1.5 font-normal first-letter:uppercase">{p.fullLabel}</th>
                  <td className="tnum px-3 py-1.5 text-right font-semibold">{p.value.toLocaleString("es-AR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

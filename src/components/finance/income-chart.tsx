"use client";

import * as React from "react";
import { AreaChart, type AreaDatum } from "@/components/charts/area-chart";
import { niceTicks } from "@/lib/charts";
import { formatARS, formatARSCompact } from "@/lib/money";

export interface ChartPoint {
  key: string;
  axisLabel: string;
  fullLabel: string;
  amountCents: number;
  count: number;
}

/**
 * Ingresos en el tiempo: área suave con degradé de marca (mismas piezas que el gráfico de peso),
 * pico destacado, tooltip + cruz al hover/toque/flechas y una tabla equivalente debajo (`<details>`).
 */
export function IncomeChart({
  points,
  summary,
  granularityLabel,
  unit,
}: {
  points: ChartPoint[];
  /** Frase para lectores de pantalla: "Ingresos por día del 01/12 al 04/12: $ 120.000 en total". */
  summary: string;
  granularityLabel: string;
  /** "día" | "semana" | "mes" */
  unit: string;
}) {
  const stats = React.useMemo(() => {
    const max = Math.max(...points.map((p) => p.amountCents), 0);
    const total = points.reduce((n, p) => n + p.amountCents, 0);
    const peak = max > 0 ? points.findIndex((p) => p.amountCents === max) : -1;
    const { ticks, max: top } = niceTicks(max);
    const data: AreaDatum[] = points.map((p, i) => ({ x: i, y: p.amountCents, xLabel: p.axisLabel }));
    return { max, total, peak, ticks, top, data, avg: points.length ? Math.round(total / points.length / 100) * 100 : 0 };
  }, [points]);

  const n = points.length;
  const describe = (i: number) => `${points[i].fullLabel}: ${formatARS(points[i].amountCents)}, ${points[i].count === 1 ? "1 cobro" : `${points[i].count} cobros`}`;

  return (
    <figure className="m-0">
      <div className="flex flex-wrap items-baseline gap-x-8 gap-y-1 pb-4 text-[13px] text-ink-3">
        {stats.peak >= 0 && n > 1 && (
          <p>
            Mejor {unit}: <span className="tnum font-semibold text-ink">{formatARS(stats.max)}</span>{" "}
            <span className="first-letter:uppercase">({points[stats.peak].axisLabel})</span>
          </p>
        )}
        <p>
          Promedio por {unit}: <span className="tnum font-semibold text-ink">{formatARS(stats.avg)}</span>
        </p>
      </div>

      <AreaChart
        data={stats.data}
        yMin={0}
        yMax={stats.top}
        yTicks={stats.ticks}
        formatY={formatARSCompact}
        height={260}
        padLeft={62}
        markers={n <= 8 ? "all" : "none"}
        callout={stats.peak >= 0 && n > 1 ? { index: stats.peak, label: formatARSCompact(stats.max) } : null}
        tooltipWidth={188}
        tooltipHeight={92}
        ariaLabel={`${summary} Usá las flechas para recorrer cada valor.`}
        describe={describe}
        tooltip={(i) => {
          const p = points[i];
          return (
            <>
              <p className="text-[12px] text-ink-3 first-letter:uppercase">{p.fullLabel}</p>
              <p className="tnum mt-0.5 font-display text-[20px] font-bold leading-tight tracking-[-0.02em]">{formatARS(p.amountCents)}</p>
              <p className="tnum mt-0.5 text-[12px] text-ink-2">
                {p.count === 1 ? "1 cobro" : `${p.count} cobros`}
                {stats.total > 0 && p.amountCents > 0 && ` · ${Math.round((p.amountCents / stats.total) * 100)}% del total`}
              </p>
            </>
          );
        }}
      />

      <figcaption className="mt-3 text-[13px] text-ink-3">{granularityLabel}. Pasá el cursor, tocá o usá las flechas para ver cada valor.</figcaption>

      <details className="group mt-3 border-t border-line pt-3">
        <summary className="cursor-pointer list-none text-[13px] font-medium text-ink-2 transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-line-strong underline-offset-4 group-open:no-underline">Ver como tabla</span>
        </summary>
        <div className="mt-3 max-h-72 overflow-auto rounded-control border border-line">
          <table className="w-full text-left text-[13.5px]">
            <caption className="sr-only">{summary}</caption>
            <thead className="sticky top-0 bg-sunken text-[12px] text-ink-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Período</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Cobros</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Ingresos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map((p) => (
                <tr key={p.key}>
                  <th scope="row" className="px-3 py-1.5 font-normal first-letter:uppercase">{p.fullLabel}</th>
                  <td className="tnum px-3 py-1.5 text-right text-ink-2">{p.count}</td>
                  <td className="tnum px-3 py-1.5 text-right font-semibold">{formatARS(p.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

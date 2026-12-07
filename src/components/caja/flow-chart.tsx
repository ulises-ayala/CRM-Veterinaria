"use client";

import * as React from "react";
import { useElementWidth } from "@/components/charts/use-element-width";
import { niceTicks } from "@/lib/charts";
import { formatARS, formatARSCompact } from "@/lib/money";
import { cn } from "@/lib/format";

export interface FlowChartPoint {
  key: string;
  axisLabel: string;
  fullLabel: string;
  incomeCents: number;
  expenseCents: number;
}

const H = 260;
const PAD = { l: 62, r: 10, t: 14, b: 30 };

/**
 * Ingresos vs egresos por período: barras agrupadas (dos series, una al lado de la otra, misma escala).
 * Ingresos = tinta, egresos = marca clara (luminosidad muy distinta: se distinguen también sin color).
 * Hover/foco por columna con tooltip, leyenda siempre visible y tabla equivalente debajo.
 */
export function FlowChart({ points, summary }: { points: FlowChartPoint[]; summary: string }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = React.useState<number | null>(null);
  const max = Math.max(...points.flatMap((p) => [p.incomeCents, p.expenseCents]), 0);
  const { ticks, max: top } = React.useMemo(() => niceTicks(max), [max]);
  const n = points.length;
  const innerW = Math.max(width - PAD.l - PAD.r, 0);
  const innerH = H - PAD.t - PAD.b;
  const slot = n ? innerW / n : 0;
  // Franjas: barras finas con radio completo (DESIGN.md §7).
  const barW = Math.min(Math.max(slot * 0.2, 3), 12);
  const gap = 3;
  const y = (v: number) => PAD.t + innerH - (top > 0 ? (v / top) * innerH : 0);
  const labelEvery = Math.max(Math.ceil(n / Math.max(Math.floor(innerW / 64), 1)), 1);
  const ap = active !== null ? points[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(PAD.l + slot * (active + 0.5) - 100, 4), Math.max(width - 204, 4)) : 0;

  return (
    <figure className="m-0">
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-ink-2" aria-hidden>
        <span className="inline-flex items-center gap-2"><span className="h-3 w-1.5 rounded-full bg-night" /> Ingresos</span>
        <span className="inline-flex items-center gap-2"><span className="h-3 w-1.5 rounded-full bg-brand-300" /> Egresos</span>
      </div>
      <div ref={ref} className="relative" onMouseLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={summary} className="block overflow-visible">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t === 0 ? undefined : "2 4"} />
                <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="tnum fill-ink-3 text-[11px]">{formatARSCompact(t)}</text>
              </g>
            ))}
            {points.map((p, i) => {
              const cx = PAD.l + slot * (i + 0.5);
              const hot = active === i;
              return (
                <g key={p.key}>
                  {hot && <rect x={PAD.l + slot * i + 2} y={PAD.t} width={Math.max(slot - 4, 0)} height={innerH} rx={Math.min(12, slot / 2)} fill="var(--sunken)" />}
                  <rect x={cx - barW - gap / 2} y={y(p.incomeCents)} width={barW} height={Math.max(innerH - (y(p.incomeCents) - PAD.t), 0)} rx={barW / 2} fill="var(--night)" />
                  <rect x={cx + gap / 2} y={y(p.expenseCents)} width={barW} height={Math.max(innerH - (y(p.expenseCents) - PAD.t), 0)} rx={barW / 2} fill="var(--brand-300)" />
                  {i % labelEvery === 0 && (
                    <text x={cx} y={H - 8} textAnchor="middle" className="fill-ink-3 text-[11px]">{p.axisLabel}</text>
                  )}
                  <rect
                    x={PAD.l + slot * i}
                    y={PAD.t}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    tabIndex={0}
                    role="img"
                    aria-label={`${p.fullLabel}: ingresos ${formatARS(p.incomeCents)}, egresos ${formatARS(p.expenseCents)}`}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    onTouchStart={() => setActive(i)}
                    className="outline-none focus-visible:stroke-brand-700 focus-visible:stroke-2"
                  />
                </g>
              );
            })}
          </svg>
        )}
        {ap && (
          <div
            className="night-scope pointer-events-none absolute top-2 z-10 w-[200px] rounded-[16px] bg-night p-3 text-night-fg shadow-pop"
            style={{ left: tipLeft }}
            aria-hidden
          >
            <p className="text-[12px] text-night-fg-2 first-letter:uppercase">{ap.fullLabel}</p>
            <dl className="tnum mt-1.5 space-y-0.5 text-[13px]">
              <div className="flex justify-between gap-3"><dt className="text-night-fg-2">Ingresos</dt><dd className="font-semibold">{formatARS(ap.incomeCents)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-night-fg-2">Egresos</dt><dd className="font-semibold">{formatARS(ap.expenseCents)}</dd></div>
              <div className="flex justify-between gap-3 border-t border-night-2 pt-1"><dt className="text-night-fg-2">Resultado</dt><dd className={cn("font-semibold", ap.incomeCents - ap.expenseCents < 0 && "text-[oklch(0.82_0.1_40)]")}>{formatARS(ap.incomeCents - ap.expenseCents)}</dd></div>
            </dl>
          </div>
        )}
      </div>
      <details className="group mt-3 border-t border-line pt-3">
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-[13px] font-medium text-ink-2 transition-colors hover:text-ink sm:min-h-0 [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-line-strong underline-offset-4 group-open:no-underline">Ver como tabla</span>
        </summary>
        <div className="mt-3 max-h-72 overflow-auto rounded-control border border-line bg-white/40">
          <table className="w-full text-left text-[13.5px]">
            <caption className="sr-only">{summary}</caption>
            <thead className="sticky top-0 bg-surface-solid text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
              <tr>
                <th scope="col" className="px-3 py-2">Período</th>
                <th scope="col" className="px-3 py-2 text-right">Ingresos</th>
                <th scope="col" className="px-3 py-2 text-right">Egresos</th>
                <th scope="col" className="px-3 py-2 text-right">Resultado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map((p) => (
                <tr key={p.key}>
                  <th scope="row" className="px-3 py-1.5 font-normal first-letter:uppercase">{p.fullLabel}</th>
                  <td className="tnum px-3 py-1.5 text-right">{formatARS(p.incomeCents)}</td>
                  <td className="tnum px-3 py-1.5 text-right">{formatARS(p.expenseCents)}</td>
                  <td className="tnum px-3 py-1.5 text-right font-semibold">{formatARS(p.incomeCents - p.expenseCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

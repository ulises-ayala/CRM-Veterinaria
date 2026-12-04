"use client";

import * as React from "react";
import { niceTicks } from "@/lib/charts";
import { formatARS, formatARSCompact } from "@/lib/money";
import { cn } from "@/lib/format";

export interface ChartPoint {
  key: string;
  axisLabel: string;
  fullLabel: string;
  amountCents: number;
  count: number;
}

const HEIGHT = 224;

/**
 * Columnas de ingresos en el tiempo, hechas a mano con HTML (sin librería).
 * Marcas finas (≤24px, extremo superior redondeado a 4px, base cuadrada, 2px de aire entre columnas),
 * grilla de filete, texto en tintas (nunca en el color de la serie), tooltip al hover y al foco,
 * navegación con flechas y una tabla equivalente debajo (`<details>`).
 */
export function IncomeChart({
  points,
  summary,
  granularityLabel,
}: {
  points: ChartPoint[];
  /** Frase para lectores de pantalla: "Ingresos por día del 01/12 al 04/12: $ 120.000 en total". */
  summary: string;
  granularityLabel: string;
}) {
  const [active, setActive] = React.useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.amountCents), 0);
  const { ticks, max: top } = niceTicks(max);
  const n = points.length;
  const peak = max > 0 ? points.findIndex((p) => p.amountCents === max) : -1;
  const every = Math.max(1, Math.ceil(n / 6));
  const align = (i: number) => (i / Math.max(n - 1, 1) < 0.28 ? "start" : i / Math.max(n - 1, 1) > 0.72 ? "end" : "center");
  const anchorClass = (i: number) =>
    align(i) === "start" ? "-translate-x-2" : align(i) === "end" ? "-translate-x-[calc(100%-8px)]" : "-translate-x-1/2";

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => {
        const cur = a ?? (e.key === "ArrowRight" ? -1 : n);
        return Math.min(n - 1, Math.max(0, cur + (e.key === "ArrowRight" ? 1 : -1)));
      });
    } else if (e.key === "Escape") setActive(null);
  }

  const a = active !== null ? points[active] : null;

  return (
    <figure className="m-0 pt-3">
      <div className="flex gap-2">
        {/* Eje Y */}
        <div className="relative w-[62px] shrink-0 text-right" style={{ height: HEIGHT }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="tnum absolute right-0 -translate-y-1/2 whitespace-nowrap text-[11.5px] text-ink-3" style={{ bottom: `${(t / top) * 100}%` }}>
              {formatARSCompact(t)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1 pr-3">
          <div
            role="group"
            aria-label={summary}
            aria-roledescription="gráfico de columnas"
            tabIndex={0}
            onKeyDown={onKeyDown}
            onBlur={() => setActive(null)}
            onPointerLeave={() => setActive(null)}
            className="relative rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-brand/40"
            style={{ height: HEIGHT }}
          >
            {/* Grilla: filetes finos, sólidos y recesivos */}
            {ticks.map((t) => (
              <div key={t} aria-hidden className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-line-strong" : "bg-line")} style={{ bottom: `${(t / top) * 100}%` }} />
            ))}

            <div className="absolute inset-0 flex items-end gap-[2px]">
              {points.map((p, i) => {
                const h = top > 0 ? (p.amountCents / top) * 100 : 0;
                return (
                  <div key={p.key} className="relative flex h-full min-w-0 flex-1 items-end justify-center" onPointerEnter={() => setActive(i)} onPointerMove={() => active !== i && setActive(i)}>
                    <div
                      aria-hidden
                      className={cn(
                        "w-full max-w-6 rounded-t-[4px] transition-[background-color] duration-150",
                        active === i ? "bg-brand-800" : "bg-brand-600",
                      )}
                      style={{ height: p.amountCents > 0 ? `max(${h}%, 3px)` : 0 }}
                    />
                    {i === peak && active === null && n > 1 && (
                      <span aria-hidden className={cn("tnum pointer-events-none absolute whitespace-nowrap text-[12px] font-semibold text-ink-2", anchorClass(i))} style={{ bottom: `calc(${h}% + 6px)`, left: "50%" }}>
                        {formatARSCompact(p.amountCents)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {a && active !== null && (
              <div
                aria-hidden
                className={cn("pointer-events-none absolute z-10 w-max min-w-[148px] max-w-[220px] rounded-control border border-line bg-surface px-3 py-2.5 shadow-pop", anchorClass(active))}
                style={{ left: `${((active + 0.5) / n) * 100}%`, bottom: `min(calc(${(a.amountCents / top) * 100}% + 14px), ${HEIGHT - 84}px)` }}
              >
                <p className="text-[12px] text-ink-3 first-letter:uppercase">{a.fullLabel}</p>
                <p className="mt-1 flex items-center gap-2">
                  <span className="h-[3px] w-3.5 rounded-full bg-brand-600" />
                  <span className="tnum text-[16px] font-semibold leading-none">{formatARS(a.amountCents)}</span>
                </p>
                <p className="tnum mt-1 text-[12px] text-ink-3">{a.count === 1 ? "1 cobro" : `${a.count} cobros`}</p>
              </div>
            )}
            <p className="sr-only" aria-live="polite">{a ? `${a.fullLabel}: ${formatARS(a.amountCents)}, ${a.count} cobros` : ""}</p>
          </div>

          {/* Eje X: pocas etiquetas, bien repartidas */}
          <div className="flex gap-[2px] pt-2" aria-hidden>
            {points.map((p, i) => (
              <div key={p.key} className="relative h-4 min-w-0 flex-1">
                {i % every === 0 && (
                  <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11.5px] text-ink-3">{p.axisLabel}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <figcaption className="mt-3 flex items-center justify-between gap-4 text-[13px] text-ink-3">
        <span>{granularityLabel}. Pasá el cursor o usá las flechas para ver cada valor.</span>
      </figcaption>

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

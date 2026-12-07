"use client";

import * as React from "react";
import { HeartPulse } from "lucide-react";
import { AreaChart, type AreaDatum } from "@/components/charts/area-chart";
import { niceRange } from "@/lib/charts";
import { FEVER_C, HYPOTHERMIA_C } from "@/lib/constants";

export interface VitalsPoint {
  at: number;
  temperatureC: number | null;
  heartRate: number | null;
  respRate: number | null;
}

const nf = (n: number, d = 1) => n.toLocaleString("es-AR", { maximumFractionDigits: d });

interface Metric {
  key: "temperatureC" | "heartRate" | "respRate";
  title: string;
  unit: string;
  digits: number;
  status?: (v: number) => string | null;
}

const METRICS: Metric[] = [
  { key: "temperatureC", title: "Temperatura", unit: "°C", digits: 1, status: (v) => (v >= FEVER_C ? "Fiebre" : v < HYPOTHERMIA_C ? "Hipotermia" : null) },
  { key: "heartRate", title: "Frecuencia cardíaca", unit: "lpm", digits: 0 },
  { key: "respRate", title: "Frecuencia respiratoria", unit: "rpm", digits: 0 },
];

/**
 * Signos vitales a lo largo de la estadía. Son magnitudes con escalas distintas, así que van como tres gráficos chicos
 * (uno por medida, cada uno con su eje) en vez de un doble eje. Un solo trazo de marca; la alerta se dice con texto.
 */
export function VitalsChart({ points, timeZone }: { points: VitalsPoint[]; timeZone: string }) {
  const sorted = React.useMemo(() => [...points].sort((a, b) => a.at - b.at), [points]);
  const span = sorted.length > 1 ? sorted[sorted.length - 1].at - sorted[0].at : 0;
  const short = span < 36 * 3_600_000;
  const label = React.useCallback(
    (ms: number) => new Intl.DateTimeFormat("es-AR", short ? { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : { timeZone, day: "numeric", month: "short" }).format(new Date(ms)).replace(/\./g, ""),
    [short, timeZone],
  );
  const full = React.useCallback((ms: number) => new Intl.DateTimeFormat("es-AR", { timeZone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)), [timeZone]);

  const series = METRICS.map((m) => {
    const pts = sorted.filter((p) => p[m.key] != null).map((p) => ({ at: p.at, v: p[m.key] as number }));
    return { m, pts };
  }).filter((s) => s.pts.length > 0);

  if (series.length === 0) {
    return (
      <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-3.5 text-sm text-ink-2">
        <HeartPulse className="size-5 shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} /> Cuando anotes signos vitales (temperatura, frecuencias), acá aparece la curva de la estadía.
      </p>
    );
  }

  return (
    <div className="divide-y divide-line [&>*]:py-5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
      {series.map(({ m, pts }) => {
        const last = pts[pts.length - 1];
        const vals = pts.map((p) => p.v);
        const range = pts.length === 1 ? niceRange(Math.min(...vals) * 0.9, Math.max(...vals) * 1.1) : niceRange(Math.min(...vals), Math.max(...vals));
        const data: AreaDatum[] = pts.map((p) => ({ x: p.at, y: p.v, xLabel: label(p.at) }));
        const status = m.status?.(last.v) ?? null;
        return (
          <div key={m.key}>
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-[14px] font-medium text-ink-2">{m.title}</h3>
              <p className="tnum text-[13px] text-ink-3">
                <span className="display-num text-[28px] text-ink">{nf(last.v, m.digits)}</span> {m.unit}
                {status && <span className="ml-2 rounded-full bg-danger-soft px-2 py-0.5 text-[12px] font-semibold text-danger-ink">{status}</span>}
                <span className="ml-2">· {full(last.at)}</span>
              </p>
            </div>
            {pts.length < 2 ? (
              <p className="rounded-control bg-sunken px-3.5 py-2.5 text-[13px] text-ink-3">Una sola lectura por ahora: con la segunda se dibuja la curva.</p>
            ) : (
              <AreaChart
                data={data}
                yMin={range.min}
                yMax={range.max}
                yTicks={range.ticks}
                formatY={(v) => nf(v, m.digits === 0 ? 0 : range.max < 5 ? 2 : 1)}
                height={150}
                padLeft={36}
                tooltipWidth={150}
                tooltipHeight={56}
                tooltipTone="night"
                ariaLabel={`${m.title} durante la estadía`}
                tooltip={(i) => (
                  <>
                    <p className="tnum text-[15px] font-semibold">{nf(pts[i].v, m.digits)} {m.unit}</p>
                    <p className="tnum text-[12px] text-night-fg-2">{full(pts[i].at)} hs</p>
                  </>
                )}
                describe={(i) => `${full(pts[i].at)}: ${nf(pts[i].v, m.digits)} ${m.unit}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

"use client";

import * as React from "react";
import { cn } from "@/lib/format";

export interface WeightPoint {
  date: string; // ISO
  label: string; // dd/MM/yyyy
  kg: number;
  note?: string | null;
}

const W = 360;
const H = 190;
const PAD = { top: 18, right: 14, bottom: 26, left: 38 };

const fmt = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 2 });

function niceRange(min: number, max: number) {
  const span = Math.max(max - min, max * 0.08, 0.2);
  const pad = span * 0.25;
  return [Math.max(0, min - pad), max + pad] as const;
}

/** Curva de peso en SVG puro: sin librerías, con hover/teclado y animación de trazo. */
export function WeightChart({ points }: { points: WeightPoint[] }) {
  const [active, setActive] = React.useState<number | null>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);

  const geo = React.useMemo(() => {
    const times = points.map((p) => new Date(p.date).getTime());
    const tMin = Math.min(...times);
    const tMax = Math.max(...times);
    const [yMin, yMax] = niceRange(Math.min(...points.map((p) => p.kg)), Math.max(...points.map((p) => p.kg)));
    const x = (t: number) => PAD.left + (tMax === tMin ? (W - PAD.left - PAD.right) / 2 : ((t - tMin) / (tMax - tMin)) * (W - PAD.left - PAD.right));
    const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
    const pts = points.map((p, i) => ({ ...p, x: x(times[i]), y: y(p.kg) }));
    const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const baseY = H - PAD.bottom;
    const area = `${line} L${pts[pts.length - 1].x.toFixed(1)} ${baseY} L${pts[0].x.toFixed(1)} ${baseY} Z`;
    const ticks = [0, 1, 2].map((i) => yMin + ((yMax - yMin) * (i + 0.5)) / 3);
    const first = new Date(points[0].date);
    const last = new Date(points[points.length - 1].date);
    const fmtM = (d: Date) => d.toLocaleDateString("es-AR", { month: "short", year: "2-digit", timeZone: "UTC" }).replace(".", "");
    return { pts, line, area, ticks, y, xLabels: [fmtM(first), fmtM(last)] };
  }, [points]);

  function onMove(e: React.PointerEvent) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    geo.pts.forEach((p, i) => {
      if (Math.abs(p.x - px) < Math.abs(geo.pts[best].x - px)) best = i;
    });
    setActive(best);
  }

  const cur = active != null ? geo.pts[active] : null;
  const grad = "wg" + React.useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-pan-y overflow-visible"
        role="img"
        aria-label={`Gráfico de peso: ${points.length} registros, de ${fmt(points[0].kg)} a ${fmt(points[points.length - 1].kg)} kilos`}
        onPointerMove={onMove}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke="var(--line)" strokeDasharray="2 4" />
            <text x={PAD.left - 8} y={geo.y(t) + 3.5} textAnchor="end" className="tnum fill-[var(--ink-3)] text-[10px]">{fmt(Math.round(t * 10) / 10)}</text>
          </g>
        ))}
        <text x={PAD.left} y={H - 6} className="fill-[var(--ink-3)] text-[10px] capitalize">{geo.xLabels[0]}</text>
        <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-[var(--ink-3)] text-[10px] capitalize">{geo.xLabels[1]}</text>

        {geo.pts.length > 1 && <path d={geo.area} fill={`url(#${grad})`} style={{ animation: "fade-up 700ms var(--ease-out) 250ms both" }} />}
        {geo.pts.length > 1 && (
          <path
            d={geo.line}
            pathLength={1}
            fill="none"
            stroke="var(--brand)"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={1}
            style={{ animation: "draw 1000ms var(--ease-out) both" }}
          />
        )}
        {cur && <line x1={cur.x} x2={cur.x} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--brand)" strokeOpacity={0.35} />}
        {geo.pts.map((p, i) => (
          <circle
            key={p.date + i}
            cx={p.x}
            cy={p.y}
            r={active === i ? 5.5 : i === geo.pts.length - 1 ? 4.5 : 3}
            fill={i === geo.pts.length - 1 || active === i ? "var(--brand)" : "var(--surface)"}
            stroke="var(--brand)"
            strokeWidth={2}
            style={{ transition: "r 150ms var(--ease-out)" }}
          />
        ))}
      </svg>

      {cur && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-[0.6rem] bg-ink px-2.5 py-1.5 text-center text-xs text-white shadow-md"
          style={{ left: `${(cur.x / W) * 100}%`, top: `${(cur.y / H) * 100 - 4}%` }}
        >
          <span className="tnum block text-sm font-semibold">{fmt(cur.kg)} kg</span>
          <span className="tnum block text-white/70">{cur.label}</span>
        </div>
      )}

      <ul className="sr-only">
        {points.map((p) => (
          <li key={p.date}>{p.label}: {fmt(p.kg)} kg</li>
        ))}
      </ul>
    </div>
  );
}

export function WeightDelta({ delta, since, className }: { delta: number; since: string; className?: string }) {
  const flat = Math.abs(delta) < 0.05;
  return (
    <p className={cn("text-[13px] text-ink-3", className)}>
      <span className={cn("tnum font-semibold", flat ? "text-ink-2" : delta > 0 ? "text-ok-ink" : "text-warn-ink")}>
        {flat ? "Sin cambios" : `${delta > 0 ? "+" : "−"}${fmt(Math.abs(Math.round(delta * 100) / 100))} kg`}
      </span>{" "}
      desde el {since}
    </p>
  );
}

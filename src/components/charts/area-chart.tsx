"use client";

import * as React from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { monotonePath, thinLabels } from "@/lib/charts";
import { cn } from "@/lib/format";
import { useElementWidth } from "./use-element-width";

export interface AreaDatum {
  /** Posición en el eje X (p. ej. milisegundos). Los puntos van ordenados de menor a mayor. */
  x: number;
  y: number;
  /** Etiqueta corta para el eje X. */
  xLabel: string;
}

export interface AreaChartProps {
  data: AreaDatum[];
  yMin: number;
  yMax: number;
  yTicks: number[];
  formatY: (v: number) => string;
  /** Contenido del tooltip del punto `i` (se muestra al pasar el cursor, tocar o navegar con flechas). */
  tooltip: (i: number) => React.ReactNode;
  /** Frase equivalente para lectores de pantalla del punto `i`. */
  describe: (i: number) => string;
  ariaLabel: string;
  height?: number;
  /** Espacio a la izquierda para las etiquetas del eje Y. */
  padLeft?: number;
  markers?: "all" | "none";
  /** Punto destacado con una etiqueta fija (el último peso, el pico de ingresos…). */
  callout?: { index: number; label: string } | null;
  tooltipWidth?: number;
  tooltipHeight?: number;
  /** `night`: píldora de tinta con texto claro (DESIGN.md §7). `glass` (por defecto): vidrio casi opaco. */
  tooltipTone?: "glass" | "night";
  className?: string;
}

const PAD_RIGHT = 14;
const PAD_TOP = 16;
const PAD_BOTTOM = 28;
const INSET = 10;

/**
 * Gráfico de área suave, hecho a mano en SVG (sin librerías): curva monótona con relleno degradé de marca,
 * cuadrícula punteada recesiva, cruz + tooltip al hover/toque, navegación con flechas, y trazo que se dibuja
 * al entrar en pantalla (con movimiento reducido solo aparece, sin recorrido).
 */
export function AreaChart({
  data,
  yMin,
  yMax,
  yTicks,
  formatY,
  tooltip,
  describe,
  ariaLabel,
  height = 220,
  padLeft = 40,
  markers = "all",
  callout,
  tooltipWidth = 176,
  tooltipHeight = 88,
  tooltipTone = "glass",
  className,
}: AreaChartProps) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const inView = useInView(wrapRef, { once: true, margin: "0px 0px -8% 0px" });
  const reduce = useReducedMotion();
  const [active, setActive] = React.useState<number | null>(null);
  const uid = "ac" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const n = data.length;

  const geo = React.useMemo(() => {
    const plotL = padLeft;
    const plotR = Math.max(width - PAD_RIGHT, plotL + 20);
    const plotT = PAD_TOP;
    const plotB = height - PAD_BOTTOM;
    const xs = data.map((d) => d.x);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const sx = (x: number) =>
      xMax === xMin ? (plotL + plotR) / 2 : plotL + INSET + ((x - xMin) / (xMax - xMin)) * (plotR - plotL - INSET * 2);
    const sy = (v: number) => plotT + (1 - (v - yMin) / (yMax - yMin || 1)) * (plotB - plotT);
    const pts = data.map((d) => ({ x: sx(d.x), y: sy(d.y) }));
    const line = monotonePath(pts);
    const area = pts.length > 1 ? `${line}L${pts[pts.length - 1].x.toFixed(2)} ${plotB}L${pts[0].x.toFixed(2)} ${plotB}Z` : "";
    const labels = thinLabels(
      data.map((d, i) => ({ x: pts[i].x, label: d.xLabel })).filter((l, i, a) => i === 0 || l.label !== a[i - 1].label),
      64,
    );
    return { plotL, plotR, plotT, plotB, sy, pts, line, area, labels };
  }, [data, width, height, padLeft, yMin, yMax]);

  function nearest(clientX: number) {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = clientX - rect.left;
    let best = 0;
    for (let i = 1; i < geo.pts.length; i++) if (Math.abs(geo.pts[i].x - px) < Math.abs(geo.pts[best].x - px)) best = i;
    setActive(best);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const k = e.key;
    if (k === "ArrowRight" || k === "ArrowLeft") {
      e.preventDefault();
      setActive((a) => {
        const cur = a ?? (k === "ArrowRight" ? -1 : n);
        return Math.min(n - 1, Math.max(0, cur + (k === "ArrowRight" ? 1 : -1)));
      });
    } else if (k === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (k === "End") {
      e.preventDefault();
      setActive(n - 1);
    } else if (k === "Escape") setActive(null);
  }

  const show = inView || !!reduce;
  const ready = width > 0;
  const cur = active !== null ? geo.pts[active] : null;
  const fade = (delay: number) => ({ duration: 0.5, delay: reduce ? 0 : delay, ease: [0.23, 1, 0.32, 1] as const });

  return (
    <div
      ref={wrapRef}
      role="group"
      aria-roledescription="gráfico de líneas"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
      onPointerMove={(e) => nearest(e.clientX)}
      onPointerDown={(e) => nearest(e.clientX)}
      onPointerLeave={(e) => e.pointerType !== "touch" && setActive(null)}
      className={cn("relative w-full touch-pan-y select-none rounded-control outline-none focus-visible:ring-[3px] focus-visible:ring-brand/40", className)}
      style={{ height }}
    >
      {ready && (
        <svg width={width} height={height} className="block overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.34" />
              <stop offset="70%" stopColor="var(--brand)" stopOpacity="0.07" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {yTicks.map((t) => {
            const y = geo.sy(t);
            const base = t === yTicks[0];
            return (
              <g key={t}>
                <line x1={geo.plotL} x2={geo.plotR} y1={y} y2={y} stroke={base ? "var(--line-strong)" : "var(--line)"} strokeDasharray={base ? undefined : "2 5"} />
                <text x={geo.plotL - 10} y={y + 3.5} textAnchor="end" className="tnum fill-ink-3 text-[11px]">
                  {formatY(t)}
                </text>
              </g>
            );
          })}

          {geo.labels.map((l, i) => {
            const first = i === 0 && l.x - geo.plotL < 30;
            const last = i === geo.labels.length - 1 && geo.plotR - l.x < 30;
            return (
              <text key={l.x} x={l.x} y={height - 8} textAnchor={first ? "start" : last ? "end" : "middle"} className="fill-ink-3 text-[11px]">
                {l.label}
              </text>
            );
          })}

          {geo.area && (
            <motion.path
              d={geo.area}
              fill={`url(#${uid}-fill)`}
              initial={{ opacity: 0 }}
              animate={{ opacity: show ? 1 : 0 }}
              transition={fade(0.45)}
            />
          )}

          {cur && (
            <line x1={cur.x} x2={cur.x} y1={geo.plotT} y2={geo.plotB} stroke="var(--brand)" strokeOpacity={0.45} strokeWidth={1.5} />
          )}

          {n > 1 && (
            <motion.path
              d={geo.line}
              fill="none"
              stroke="var(--brand)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? { opacity: 0 } : { pathLength: 0, opacity: 0 }}
              animate={show ? (reduce ? { opacity: 1 } : { pathLength: 1, opacity: 1 }) : undefined}
              transition={reduce ? { duration: 0.4 } : { duration: 1.1, ease: [0.23, 1, 0.32, 1] }}
            />
          )}

          {markers === "all" &&
            geo.pts.map((p, i) => {
              const isLast = i === n - 1;
              if (isLast) return null; // el último se dibuja aparte, destacado
              return (
                <motion.circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={active === i ? 5 : 3.5}
                  fill="var(--surface-solid)"
                  stroke="var(--brand)"
                  strokeWidth={2}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: show ? 1 : 0 }}
                  transition={fade(reduce ? 0 : 0.5 + Math.min(i, 12) * 0.05)}
                  style={{ transition: "r 140ms var(--ease-out)" }}
                />
              );
            })}

          {markers === "all" && n >= 1 && (
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: show ? 1 : 0 }} transition={fade(reduce ? 0 : 0.9)}>
              <circle cx={geo.pts[n - 1].x} cy={geo.pts[n - 1].y} r={10} fill="var(--brand)" fillOpacity={0.16} />
              <circle cx={geo.pts[n - 1].x} cy={geo.pts[n - 1].y} r={5} fill="var(--brand)" stroke="var(--surface-solid)" strokeWidth={2} />
            </motion.g>
          )}


          {cur && (
            <g>
              <circle cx={cur.x} cy={cur.y} r={9} fill="var(--brand)" fillOpacity={0.18} />
              <circle cx={cur.x} cy={cur.y} r={5} fill="var(--brand)" stroke="var(--surface-solid)" strokeWidth={2} />
            </g>
          )}

          {callout && active === null && geo.pts[callout.index] && (
            <Callout x={geo.pts[callout.index].x} y={geo.pts[callout.index].y} label={callout.label} min={geo.plotL} max={width - 2} show={show} reduce={!!reduce} dot={markers === "none"} />
          )}
        </svg>
      )}

      {ready && cur && active !== null && (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute z-10 px-3 py-2.5 shadow-pop",
            tooltipTone === "night" ? "night-scope rounded-[16px] bg-night text-night-fg" : "rounded-control glass-pop",
          )}
          style={{
            width: tooltipWidth,
            left: Math.min(Math.max(cur.x - tooltipWidth / 2, 0), Math.max(width - tooltipWidth, 0)),
            top: cur.y - tooltipHeight - 16 >= -8 ? cur.y - tooltipHeight - 16 : cur.y + 18,
            transition: "left 110ms var(--ease-out), top 110ms var(--ease-out)",
          }}
        >
          {tooltip(active)}
        </div>
      )}

      <p className="sr-only" aria-live="polite">{active !== null ? describe(active) : ""}</p>
      <ul className="sr-only">
        {data.map((_, i) => (
          <li key={i}>{describe(i)}</li>
        ))}
      </ul>
    </div>
  );
}

function Callout({ x, y, label, min, max, show, reduce, dot }: { x: number; y: number; label: string; min: number; max: number; show: boolean; reduce: boolean; dot: boolean }) {
  const w = label.length * 6.8 + 20;
  const left = Math.min(Math.max(x - w / 2, min), max - w);
  const top = Math.max(y - 38, 0);
  return (
    <motion.g initial={{ opacity: 0 }} animate={{ opacity: show ? 1 : 0 }} transition={{ duration: 0.45, delay: reduce ? 0 : 1, ease: [0.23, 1, 0.32, 1] }}>
      {dot && (
        <>
          <circle cx={x} cy={y} r={9} fill="var(--brand)" fillOpacity={0.16} />
          <circle cx={x} cy={y} r={4.5} fill="var(--brand)" stroke="var(--surface-solid)" strokeWidth={2} />
        </>
      )}
      <rect x={left} y={top} width={w} height={24} rx={12} fill="var(--night)" />
      <text x={left + w / 2} y={top + 16} textAnchor="middle" className="tnum text-[12px] font-semibold" fill="var(--night-fg)">
        {label}
      </text>
    </motion.g>
  );
}

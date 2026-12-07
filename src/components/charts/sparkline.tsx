import { monotonePath } from "@/lib/charts";
import { cn } from "@/lib/format";

const W = 120;
const H = 40;

/**
 * Mini curva para KPIs: sin ejes ni texto (el número grande ya lo dice). Se estira al ancho del
 * contenedor (`preserveAspectRatio="none"` + trazo no escalable) y el punto final es HTML para no deformarse.
 * Es solo CSS: se puede renderizar en el servidor.
 */
export function Sparkline({
  values,
  tone = "brand",
  className,
  label,
}: {
  values: number[];
  /** `ink`: trazo de tinta, para la tarjeta de acento (sobre marca, la marca no contrasta). */
  tone?: "brand" | "onDark" | "ink";
  className?: string;
  /** Descripción para lectores de pantalla; si falta, el gráfico se oculta (decorativo). */
  label?: string;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padY = 5;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * W,
    y: padY + (1 - (v - min) / span) * (H - padY * 2),
  }));
  const line = monotonePath(pts);
  const area = `${line}L${W} ${H}L0 ${H}Z`;
  const last = pts[pts.length - 1];
  const id = `sp${values.length}${Math.round(values[0])}${Math.round(values[values.length - 1])}${tone}`;
  const stroke = tone === "onDark" ? "var(--brand)" : tone === "ink" ? "var(--ink)" : "var(--brand-600)";
  return (
    <div className={cn("relative", className)} style={{ height: H }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={tone === "onDark" ? 0.4 : tone === "ink" ? 0.14 : 0.26} />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${id})`} className="area-in" />
        <path d={line} pathLength={1} fill="none" stroke={stroke} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="draw-in" />
      </svg>
      <span
        aria-hidden
        className="area-in absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-[3px]"
        style={{
          left: `${(last.x / W) * 100}%`,
          top: `${(last.y / H) * 100}%`,
          background: stroke,
          ["--tw-ring-color" as string]: tone === "onDark" ? "color-mix(in oklch, var(--brand) 30%, transparent)" : tone === "ink" ? "color-mix(in oklch, var(--ink) 14%, transparent)" : "color-mix(in oklch, var(--brand) 22%, transparent)",
        }}
      />
    </div>
  );
}

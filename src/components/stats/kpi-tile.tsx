import { DeltaChip } from "@/components/charts/delta-chip";
import { cn } from "@/lib/format";
import type { Delta } from "@/lib/stats";

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

/** Variación contra el período anterior: flecha + porcentaje + texto (nunca solo color). */
export function DeltaLine({ delta, versus, money, dark, className }: { delta: Delta; versus: string; money?: boolean; dark?: boolean; className?: string }) {
  const muted = dark ? "text-night-fg-2" : "text-ink-3";
  if (delta.pct === null) {
    return (
      <p className={cn("text-[12.5px]", muted, className)}>
        Sin base para comparar <span className="tnum">({versus})</span>
      </p>
    );
  }
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <DeltaChip direction={delta.direction} tone={dark ? "onDark" : money ? "money" : "brand"}>
        {delta.direction === "flat" ? "Sin cambios" : pct(delta.pct)}
      </DeltaChip>
      <span className={cn("tnum text-[12.5px]", muted)}>vs. {versus}</span>
    </div>
  );
}

/**
 * Tile de un indicador: etiqueta, número grande (tabular) y, si corresponde, variación.
 * `hero` usa el bloque noche (uno por sección, a lo sumo).
 */
export function KpiTile({
  label,
  value,
  hero,
  footnote,
  children,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hero?: boolean;
  /** Línea de apoyo bajo el número (desglose, contexto). */
  footnote?: React.ReactNode;
  /** Variación u otro pie (suele ser un `DeltaLine`). */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-card p-5", hero ? "night-scope bg-night text-night-fg" : "border border-line bg-surface", className)}>
      <p className={cn("text-[13px] font-medium", hero ? "text-night-fg-2" : "text-ink-2")}>{label}</p>
      <p className={cn("tnum mt-2 font-display font-bold leading-none tracking-[-0.03em]", hero ? "text-[40px] sm:text-[46px]" : "text-[32px]")}>{value}</p>
      {footnote && <p className={cn("mt-2 text-[13px] leading-snug", hero ? "text-night-fg-2" : "text-ink-3")}>{footnote}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

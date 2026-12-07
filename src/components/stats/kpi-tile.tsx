import { DeltaChip } from "@/components/charts/delta-chip";
import { Figure } from "@/components/charts/panel-kit";
import { cn } from "@/lib/format";
import type { Delta } from "@/lib/stats";

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;

/** Variación contra el período anterior: flecha + porcentaje + texto (nunca solo color). */
export function DeltaLine({ delta, versus, money, dark, className }: { delta: Delta; versus: string; money?: boolean; dark?: boolean; className?: string }) {
  const muted = dark ? "text-night-fg-2" : "text-ink-2";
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
 * Tile de un indicador: etiqueta, número grande liviano (las partes secundarias en gris) y, si corresponde, variación.
 * Es un panel de vidrio; `hero` es la tarjeta de acento de marca (una por sección, a lo sumo).
 */
export function KpiTile({
  label,
  value,
  hero,
  tone,
  footnote,
  children,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hero?: boolean;
  /** `danger`: el número es una alerta (vencidos). */
  tone?: "danger";
  /** Línea de apoyo bajo el número (desglose, contexto). */
  footnote?: React.ReactNode;
  /** Variación u otro pie (suele ser un `DeltaLine`). */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col rounded-card p-5", hero ? "glass-accent sm:p-6" : "glass", className)}>
      <p className="text-[13px] font-medium text-ink-2">{label}</p>
      <p className={cn("display-num mt-3", hero ? "text-[44px] sm:text-[52px]" : "text-[38px]", tone === "danger" && "text-danger-ink")}>
        {typeof value === "string" ? <Figure value={value} mutedClassName={tone === "danger" ? "opacity-60" : hero ? "text-ink-2" : "text-ink-3"} /> : value}
      </p>
      {footnote && <p className={cn("mt-2.5 text-[13px] leading-snug", hero ? "text-ink-2" : "text-ink-3")}>{footnote}</p>}
      {children && <div className="mt-auto pt-3">{children}</div>}
    </div>
  );
}

import Link from "next/link";
import { BarFill } from "@/components/charts/reveal";
import { cn } from "@/lib/format";

export interface RankBarItem {
  key: string;
  label: string;
  /** Valor para el largo de la barra. */
  value: number;
  /** Texto del valor ("$ 120.000", "14"). */
  valueLabel: string;
  /** Texto chico a la derecha o debajo (ej. "12%" o "3 u"). */
  sub?: string;
  href?: string;
  /** Un resto agrupado ("Otros", "Sin dato"): barra apagada. */
  muted?: boolean;
}

/**
 * Ranking en barras horizontales: etiqueta a la izquierda, número exacto a la derecha, una sola serie de marca.
 * Las barras crecen al entrar en pantalla (BarFill). Sin color por categoría: el orden ES el mensaje.
 */
export function RankBars({ items, ariaLabel, empty = "Sin datos en este período." }: { items: RankBarItem[]; ariaLabel: string; empty?: string }) {
  if (items.length === 0) return <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">{empty}</p>;
  const top = Math.max(...items.map((i) => i.value), 1);
  return (
    <ol aria-label={ariaLabel} className="space-y-3">
      {items.map((it, i) => {
        const label = it.href ? (
          <Link href={it.href} className="truncate font-medium underline-offset-4 hover:underline">{it.label}</Link>
        ) : (
          <span className="truncate font-medium">{it.label}</span>
        );
        return (
          <li key={it.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              {label}
              <span className="tnum shrink-0">
                <span className="font-semibold">{it.valueLabel}</span>
                {it.sub && <span className="ml-2 text-[12.5px] text-ink-3">{it.sub}</span>}
              </span>
            </div>
            <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-sunken">
              <BarFill ratio={Math.max(it.value / top, 0.02)} delay={i * 0.04} className={cn("rounded-full", it.muted ? "bg-ink-3/45" : "bg-brand-600")} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

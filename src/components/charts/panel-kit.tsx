import * as React from "react";
import { cn } from "@/lib/format";

/**
 * Piezas v3 compartidas por las pantallas de gestión (internación, ventas, inventario, caja, cobros,
 * estadísticas, configuración). Son solo clases y marcado: se pueden renderizar en el servidor.
 */

/** Panel de vidrio con su encabezado adentro (DESIGN.md §2: "paneles para agrupar"). */
export function Panel({
  title,
  description,
  action,
  as: Heading = "h2",
  className,
  headerClassName,
  children,
  ...props
}: Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  as?: "h2" | "h3";
  headerClassName?: string;
}) {
  return (
    <section className={cn("glass min-w-0 rounded-card p-5 sm:p-6", className)} {...props}>
      {(title || action) && (
        <header className={cn("mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2", headerClassName)}>
          <div className="min-w-0">
            {title && <Heading className="text-[20px] font-medium leading-tight tracking-[-0.02em]">{title}</Heading>}
            {description && <p className="mt-1 text-[13px] text-ink-3">{description}</p>}
          </div>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/**
 * Grupo de paneles con título de sección afuera, sobre el fondo claro (debajo del degradé acero):
 * "Clientes y pacientes" + grilla de paneles. El título es un h2; los paneles de adentro usan h3.
 */
export function PanelGroup({
  title,
  description,
  action,
  className,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const id = `grupo-${typeof title === "string" ? title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-") : "seccion"}`;
  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-1">
        <div className="min-w-0">
          <h2 id={id} className="text-[28px] leading-tight sm:text-[32px]">{title}</h2>
          {description && <p className="mt-1.5 text-[14px] text-ink-2">{description}</p>}
        </div>
        {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
      </header>
      {children}
    </section>
  );
}

/** Pista de las pestañas de vista (Movimientos/Análisis, Tablero/Calendario…): píldora blanca translúcida con canto. */
export const tabsTrackClass = "inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-edge bg-white/45 p-1";

/** Pestaña de vista: activa = píldora de tinta (como `Segmented` y `chipClass`). Target ≥ 40px en celular. */
export function tabClass(active: boolean, extra?: string) {
  return cn(
    "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium sm:h-9",
    "transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97]",
    active ? "bg-night text-night-fg" : "text-ink-2 hover:bg-white/75 hover:text-ink",
    extra,
  );
}

/** Contador gris al lado del label de una pestaña o filtro ("Pendientes 3"). Sobre la píldora de tinta se aclara. */
export function TabCount({ n, active, tone }: { n: number; active?: boolean; tone?: "apricot" }) {
  return (
    <span
      className={cn(
        "tnum grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold",
        tone === "apricot" ? "bg-apricot text-apricot-ink" : active ? "bg-white/15 text-night-fg" : "bg-sunken text-ink-2",
      )}
    >
      {n}
    </span>
  );
}

/**
 * Número grande liviano con las partes secundarias en gris: "$ 36.900,00" → "$" y ",00" en `ink-3`; "48%" → "%".
 * Va dentro de un elemento con `display-num` (o la tipografía que corresponda); solo arma los spans.
 */
export function Figure({ value, mutedClassName = "text-ink-3" }: { value: string; mutedClassName?: string }) {
  const m = /^([-−]?)(\$\s?)?([\s\S]*?)(,\d{2}|\s?%)?$/u.exec(value);
  if (!m) return <>{value}</>;
  const [, sign, currency, main, suffix] = m;
  return (
    <>
      {sign}
      {currency && <span className={mutedClassName}>{currency}</span>}
      {main}
      {suffix && <span className={mutedClassName}>{suffix}</span>}
    </>
  );
}

/**
 * Tira de indicadores en un panel ("Vendido · Comprobantes · Cobrado · A cuenta"): números grandes y livianos
 * separados por filetes verticales. `className` define las columnas (por defecto 2 → 4).
 */
export function StatStrip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <dl className={cn("glass mb-3 grid grid-cols-2 gap-y-5 rounded-card py-5 sm:divide-x sm:divide-line", className ?? "sm:grid-cols-4")}>
      {children}
    </dl>
  );
}

export function Stat({ label, value, tone, hint }: { label: string; value: string; tone?: "warn" | "danger"; hint?: React.ReactNode }) {
  return (
    <div className="@container min-w-0 px-5 sm:px-6">
      <dt className="text-[13px] font-medium text-ink-2">{label}</dt>
      <dd className={cn("display-num mt-2 truncate text-[length:clamp(22px,18cqi,34px)]", tone === "warn" && "text-warn-ink", tone === "danger" && "text-danger-ink")}>
        <Figure value={value} mutedClassName={tone ? "opacity-60" : "text-ink-3"} />
      </dd>
      {hint && <dd className="tnum mt-1.5 text-[12.5px] text-ink-3 sm:truncate">{hint}</dd>}
    </div>
  );
}

/** Lista dentro de un panel: filas con filete y hover hundido (las filas usan `rowClass`). */
export const listPanelClass = "glass divide-y divide-line rounded-card px-2 py-1.5 sm:px-3";
export const rowClass = "rounded-control px-3 transition-colors hover:bg-sunken";

/** Aviso dentro de un panel (sin datos, recortes, notas): zona hundida con radio de control. */
export const noteClass = "rounded-control bg-sunken px-4 py-3 text-sm text-ink-2";

/** Encabezado de tabla v3: mayúsculas chicas en `ink-3`. */
export const thClass = "text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3";

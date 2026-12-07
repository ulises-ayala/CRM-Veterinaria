import { CUBE, formatMeasure, type CubeConfig } from "@/lib/cube";
import { cn } from "@/lib/format";
import type { PivotResult } from "@/lib/pivot";

/** Intensidad del sombreado: un solo tono de marca, de leve a marcado. El número SIEMPRE se ve (nunca solo color). */
function heat(value: number, max: number): React.CSSProperties | undefined {
  if (value <= 0 || max <= 0) return undefined;
  const pct = 8 + Math.round((value / max) * 46);
  return { backgroundColor: `color-mix(in oklch, var(--brand) ${pct}%, var(--surface-solid))` };
}

/**
 * Tabla dinámica con totales por fila y por columna. La primera columna queda fija al desplazar,
 * y el desplazamiento horizontal es del contenedor (no de la página).
 */
export function PivotTable({ result, config }: { result: PivotResult; config: CubeConfig }) {
  const def = CUBE[config.fact];
  const measure = def.measures.find((m) => m.key === config.measure)!;
  const rowDim = def.dimensions.find((d) => d.key === config.rowDim)!;
  const colDim = config.colDim ? def.dimensions.find((d) => d.key === config.colDim) : null;
  const fmt = (v: number) => formatMeasure(measure.kind, v);
  const th = "whitespace-nowrap px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3";
  /** Primera columna fija: fondo opaco (el vidrio es translúcido y dejaría ver las celdas que pasan por debajo). */
  const sticky = "sticky left-0 z-10 bg-surface-solid pl-5 sm:pl-6";

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-separate border-spacing-0 text-[14px]">
        <caption className="sr-only">
          {measure.label} de {def.label.toLowerCase()} por {rowDim.label.toLowerCase()}
          {colDim ? ` y ${colDim.label.toLowerCase()}` : ""}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={cn(sticky, "border-b border-line px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3")}>
              {rowDim.label}
              {colDim && <span className="font-medium"> ╲ {colDim.label}</span>}
            </th>
            {result.hasCols && result.cols.map((c) => (
              <th key={c.key} scope="col" className={cn(th, "border-b border-line")}>{c.label}</th>
            ))}
            <th scope="col" className={cn(th, "border-b border-l border-line pr-5 text-ink sm:pr-6")}>Total</th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={r.key} className="group transition-colors hover:bg-sunken">
              <th scope="row" className={cn(sticky, "max-w-[16rem] truncate border-b border-line px-3 py-2.5 text-left text-[14px] font-medium group-hover:bg-[color-mix(in_oklch,var(--surface-solid),var(--ink)_5%)]", r.isOthers && "italic text-ink-2")}>
                {r.label}
              </th>
              {result.hasCols && result.cells[i].map((v, j) => (
                <td key={j} style={heat(v, result.max)} className={cn("tnum border-b border-line px-3 py-2.5 text-right", v === 0 && "text-ink-3")}>
                  {v === 0 ? "–" : fmt(v)}
                </td>
              ))}
              <td className="tnum border-b border-l border-line px-3 py-2.5 pr-5 text-right font-semibold sm:pr-6">{fmt(result.rowTotals[i])}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className={cn(sticky, "px-3 py-3.5 text-left font-semibold")}>Total</th>
            {result.hasCols && result.colTotals.map((v, j) => (
              <td key={j} className="tnum bg-sunken px-3 py-3.5 text-right font-semibold">{fmt(v)}</td>
            ))}
            <td className="tnum border-l border-line bg-sunken px-3 py-3.5 pr-5 text-right font-semibold sm:pr-6">{fmt(result.grand)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

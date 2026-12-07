import { CUBE, formatMeasure, type CubeConfig } from "@/lib/cube";
import { cn } from "@/lib/format";
import type { PivotResult } from "@/lib/pivot";

/** Intensidad del sombreado: un solo tono de marca, de leve a marcado. El número SIEMPRE se ve (nunca solo color). */
function heat(value: number, max: number): React.CSSProperties | undefined {
  if (value <= 0 || max <= 0) return undefined;
  const pct = 8 + Math.round((value / max) * 46);
  return { backgroundColor: `color-mix(in oklch, var(--brand) ${pct}%, var(--surface))` };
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
  const th = "whitespace-nowrap px-3 py-2.5 text-right text-[12.5px] font-medium text-ink-2";

  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-max border-separate border-spacing-0 text-[14px]">
        <caption className="sr-only">
          {measure.label} de {def.label.toLowerCase()} por {rowDim.label.toLowerCase()}
          {colDim ? ` y ${colDim.label.toLowerCase()}` : ""}
        </caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-10 border-b border-line-strong bg-paper px-3 py-2.5 text-left text-[12.5px] font-medium text-ink-2 first:pl-0">
              {rowDim.label}
              {colDim && <span className="font-normal text-ink-3"> ╲ {colDim.label}</span>}
            </th>
            {result.hasCols && result.cols.map((c) => (
              <th key={c.key} scope="col" className={cn(th, "border-b border-line-strong")}>{c.label}</th>
            ))}
            <th scope="col" className={cn(th, "border-b border-line-strong border-l border-l-line font-semibold text-ink")}>Total</th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={r.key} className="group">
              <th scope="row" className={cn("sticky left-0 z-10 max-w-[16rem] truncate border-b border-line/70 bg-paper px-3 py-2 text-left text-[14px] font-medium first:pl-0 group-hover:bg-sunken", r.isOthers && "italic text-ink-2")}>
                {r.label}
              </th>
              {result.hasCols && result.cells[i].map((v, j) => (
                <td key={j} style={heat(v, result.max)} className={cn("tnum border-b border-line/70 px-3 py-2 text-right", v === 0 && "text-ink-3")}>
                  {v === 0 ? "–" : fmt(v)}
                </td>
              ))}
              <td className="tnum border-b border-l border-line/70 border-l-line px-3 py-2 text-right font-semibold">{fmt(result.rowTotals[i])}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="sticky left-0 z-10 bg-paper px-3 py-3 text-left font-semibold first:pl-0">Total</th>
            {result.hasCols && result.colTotals.map((v, j) => (
              <td key={j} className="tnum px-3 py-3 text-right font-semibold">{fmt(v)}</td>
            ))}
            <td className="tnum border-l border-line px-3 py-3 text-right font-bold">{fmt(result.grand)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

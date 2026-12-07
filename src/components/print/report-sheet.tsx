import type { Clinic } from "@prisma/client";
import { Letterhead } from "./letterhead";
import { PrintHeading } from "./print-sheet";
import { exportColumns, formatCell, type CellKind, type ReportTable } from "@/lib/reports";
import { cn } from "@/lib/format";

const RIGHT: CellKind[] = ["money", "int", "percent", "decimal", "days"];

/** Reporte para imprimir (apaisado): membrete, filtros aplicados, tabla con totales y pie con la fecha. */
export function ReportSheet({
  clinic,
  title,
  issued,
  filters,
  table,
}: {
  clinic: Pick<Clinic, "name" | "logoUrl" | "address" | "phone" | "email">;
  title: string;
  issued: string;
  /** Frases con los filtros aplicados ("Período: 01/06/2026 – 06/12/2026"). */
  filters: string[];
  table: ReportTable;
}) {
  const cols = exportColumns(table);
  return (
    <>
      <style
        // CSS fijo, sin datos del usuario: hoja apaisada porque los reportes son anchos.
        dangerouslySetInnerHTML={{
          __html: `@page { size: A4 landscape; margin: 12mm 12mm; }
.print-sheet { max-width: 297mm !important; }
@media print { .print-sheet { max-width: none !important; } }`,
        }}
      />
      <Letterhead clinic={clinic} title={title} issued={issued} />
      <p className="mt-4 text-[13px] font-medium">{table.summary}</p>
      {filters.length > 0 && <p className="mt-1 text-[12px] text-ink-3">{filters.join("  ·  ")}</p>}
      <PrintHeading>Detalle</PrintHeading>
      {table.rows.length === 0 ? (
        <p className="text-ink-3">No hay filas para mostrar con estos filtros.</p>
      ) : (
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-max text-left text-[12px] print:min-w-0">
            <thead>
              <tr className="border-b border-ink/40 text-[11px] text-ink-3">
                {cols.map((c) => (
                  <th key={c.key} className={cn("py-1.5 pr-3 font-medium last:pr-0", RIGHT.includes(c.kind) && "text-right")}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-b border-line align-top">
                  {cols.map((c) => (
                    <td key={c.key} className={cn("py-1.5 pr-3 last:pr-0", RIGHT.includes(c.kind) && "tnum text-right", c.kind === "date" && "tnum whitespace-nowrap")}>
                      {formatCell(c.kind, r[c.key] ?? null)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            {table.totals && (
              <tfoot>
                <tr className="border-t-2 border-ink/70 font-semibold">
                  {cols.map((c, i) => (
                    <td key={c.key} className={cn("py-2 pr-3 last:pr-0", RIGHT.includes(c.kind) && "tnum text-right")}>
                      {i === 0 ? "Total" : table.totals![c.key] !== undefined ? formatCell(c.kind, table.totals![c.key]) : ""}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {table.truncated && <p className="mt-3 text-[11.5px] text-ink-3">Se muestran las primeras {table.rows.length} de {table.totalRows} filas. Acotá el período para ver el resto.</p>}
      {table.note && <p className="mt-3 text-[11.5px] text-ink-3">{table.note}</p>}
    </>
  );
}

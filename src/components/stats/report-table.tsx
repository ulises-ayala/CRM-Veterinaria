import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/format";
import { formatCell, type CellKind, type ReportColumn, type ReportRow, type ReportTable } from "@/lib/reports";

const RIGHT: CellKind[] = ["money", "int", "percent", "decimal", "days"];
const isRight = (c: ReportColumn) => RIGHT.includes(c.kind);

function CellContent({ col, row }: { col: ReportColumn; row: ReportRow }) {
  const text = formatCell(col.kind, row[col.key] ?? null);
  const href = col.linkKey ? row[col.linkKey] : null;
  if (href && row[col.key] !== null && typeof href === "string") {
    const external = href.startsWith("http");
    return external ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-800 underline decoration-line-strong underline-offset-4 hover:decoration-brand-800">{text}</a>
    ) : (
      <Link href={href} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">{text}</Link>
    );
  }
  return <>{text}</>;
}

/**
 * Tabla de un reporte: encabezados que ordenan (links, así se comparte por URL), fila de totales y desplazamiento
 * horizontal dentro de su propio contenedor (nunca de la página).
 */
export function ReportTableView({
  table,
  sortKey,
  sortDir,
  sortHref,
}: {
  table: ReportTable;
  sortKey: string;
  sortDir: "asc" | "desc";
  /** Arma el link para ordenar por una columna. */
  sortHref: (key: string, dir: "asc" | "desc") => string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max border-collapse text-left text-[14px]">
        <caption className="sr-only">{table.summary}</caption>
        <thead>
          <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
            {table.columns.map((c) => {
              const active = c.key === sortKey;
              const nextDir = active ? (sortDir === "asc" ? "desc" : "asc") : isRight(c) || c.kind === "date" ? "desc" : "asc";
              const Icon = active ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                  className={cn("whitespace-nowrap px-3 py-3 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6", isRight(c) && "text-right")}
                >
                  {c.fixed ? (
                    c.label
                  ) : (
                    <Link
                      href={sortHref(c.key, nextDir)}
                      replace
                      scroll={false}
                      className={cn("inline-flex items-center gap-1 rounded-sm uppercase transition-colors hover:text-ink", active && "text-ink", isRight(c) && "flex-row-reverse")}
                    >
                      {c.label}
                      <Icon className={cn("size-3", !active && "opacity-40")} aria-hidden />
                    </Link>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {table.rows.map((row, i) => (
            <tr key={i} className="transition-colors hover:bg-sunken">
              {table.columns.map((c, ci) => (
                <td
                  key={c.key}
                  className={cn(
                    "px-3 py-3 align-top first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6",
                    isRight(c) && "tnum text-right",
                    c.kind === "date" && "tnum whitespace-nowrap",
                    c.kind === "text" && ci > 0 && c.key === "notes" && "min-w-[16rem] max-w-md text-ink-2",
                    (row[c.key] === null || row[c.key] === "") && "text-ink-3",
                  )}
                >
                  <CellContent col={c} row={row} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {table.totals && (
          <tfoot>
            <tr className="border-t border-line-strong bg-sunken font-semibold">
              {table.columns.map((c, ci) => (
                <td key={c.key} className={cn("px-3 py-3.5 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6", isRight(c) && "tnum text-right")}>
                  {ci === 0 ? "Total" : table.totals![c.key] !== undefined ? formatCell(c.kind, table.totals![c.key]) : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

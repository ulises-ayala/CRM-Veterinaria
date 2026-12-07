import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { STOCK_MOVEMENT_LABEL, type StockMovementType } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, formatSaleNumber } from "@/lib/sales-math";

export interface MovementRow {
  id: string;
  type: string;
  qtyMilli: number;
  stockAfterMilli: number;
  unitCostCents: number | null;
  note: string | null;
  createdAt: Date;
  product: { id: string; name: string; code: string; unitLabel: string };
  createdBy: { name: string } | null;
  sale: { id: string; number: number } | null;
  purchase: { id: string; number: number } | null;
}

/** Kardex: una fila por movimiento con su origen enlazado y el stock resultante. */
export function MovementList({ rows, tz, showProduct }: { rows: MovementRow[]; tz: string; showProduct?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((m) => {
        const inbound = m.qtyMilli > 0;
        const origin = m.sale ? { href: `/panel/ventas/${m.sale.id}`, label: `Venta ${formatSaleNumber(m.sale.number)}` } : m.purchase ? { href: `/panel/inventario/compras/${m.purchase.id}`, label: `Compra ${formatSaleNumber(m.purchase.number)}` } : null;
        return (
          <li key={m.id} className="flex items-center gap-3.5 rounded-control px-3 py-3 transition-colors hover:bg-sunken">
            <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", inbound ? "bg-ok-soft text-ok-ink" : "pill-white text-ink-2")} aria-hidden>
              {inbound ? <ArrowUpRight className="size-4" strokeWidth={1.75} /> : <ArrowDownRight className="size-4" strokeWidth={1.75} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium">
                {showProduct && <>{m.product.name} <span className="font-normal text-ink-3">· </span></>}
                {STOCK_MOVEMENT_LABEL[m.type as StockMovementType] ?? m.type}
                {origin && <> · <Link href={origin.href} className="text-brand-700 underline-offset-2 hover:underline">{origin.label}</Link></>}
              </p>
              <p className="tnum truncate text-[13px] text-ink-3">
                {formatDateTime(m.createdAt, tz)}{m.createdBy ? ` · ${m.createdBy.name}` : ""}{m.note && m.note !== STOCK_MOVEMENT_LABEL[m.type as StockMovementType] && !/^N° \d+$/.test(m.note) ? ` · ${m.note}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className={cn("tnum block text-[15px] font-semibold", inbound ? "text-ok-ink" : "text-ink")}>{inbound ? "+" : "−"}{formatQty(Math.abs(m.qtyMilli), m.product.unitLabel)}</span>
              <span className="tnum block text-[12px] text-ink-3">quedan {formatQty(m.stockAfterMilli, m.product.unitLabel)}{m.unitCostCents ? ` · ${formatARS(m.unitCostCents)}` : ""}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

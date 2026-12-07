import Link from "next/link";
import { Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SALE_SOURCE_LABEL, type SaleSource } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatSaleNumber } from "@/lib/sales-math";
import { itemsSummary } from "./sales-list";

export interface LinkedSale {
  id: string;
  number: number;
  status: string;
  source: string;
  totalCents: number;
  balanceCents: number;
  completedAt: Date | null;
  createdAt: Date;
  items: { description: string }[];
  _count: { items: number };
}

/** Últimas ventas de una mascota o un cliente, para sus fichas. */
export function SalesLinkList({ sales, emptyText }: { sales: LinkedSale[]; emptyText: string }) {
  if (sales.length === 0) {
    return (
      <p className="flex items-center gap-3 rounded-control bg-sunken px-4 py-3.5 text-sm text-ink-2">
        <Receipt className="size-5 shrink-0 text-ink-3" aria-hidden strokeWidth={1.75} /> {emptyText}
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-line">
        {sales.map((s) => (
          <li key={s.id}>
            <Link href={`/panel/ventas/${s.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-control px-2 py-3 transition-colors hover:bg-sunken">
              <div className="min-w-0">
                <p className="flex items-center gap-2 truncate text-sm font-semibold">
                  <span className={`truncate ${s.status === "VOIDED" ? "text-ink-3 line-through" : ""}`}>{itemsSummary(s.items.map((i) => ({ description: i.description, qtyMilli: 1000, unitLabel: "u" })))}{s._count.items > s.items.length ? ` y ${s._count.items - s.items.length} más` : ""}</span>
                </p>
                <p className="tnum flex flex-wrap items-center gap-x-2 text-[13px] text-ink-3">
                  {formatDate(s.completedAt ?? s.createdAt)} · {formatSaleNumber(s.number)}
                  {s.status === "OPEN" && <Badge tone="apricot">{SALE_SOURCE_LABEL[s.source as SaleSource] ?? "Pendiente"} · sin cobrar</Badge>}
                  {s.status === "VOIDED" && <Badge tone="danger">Anulada</Badge>}
                  {s.status === "COMPLETED" && s.balanceCents > 0 && <Badge tone="warn">Debe {formatARS(s.balanceCents)}</Badge>}
                </p>
              </div>
              <p className="tnum shrink-0 text-[15px] font-semibold">{formatARS(s.totalCents)}</p>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/panel/ventas" className="mt-2 inline-block text-[13px] font-medium text-brand-700 underline-offset-2 hover:underline">Ver todas las ventas</Link>
    </>
  );
}

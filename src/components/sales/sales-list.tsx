import Link from "next/link";
import { ChevronRight, Receipt, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Figure } from "@/components/charts/panel-kit";
import { PAYMENT_METHOD_LABEL, SALE_SOURCE_LABEL, type PaymentMethod, type SaleSource } from "@/lib/constants";
import { formatSaleNumber, formatQty } from "@/lib/sales-math";
import { formatARS } from "@/lib/money";

export interface SaleRowData {
  id: string;
  number: number;
  status: string;
  source: string;
  timeLabel: string;
  totalCents: number;
  balanceCents: number;
  ownerName: string | null;
  pet: { name: string; species: string; photoUrl: string | null } | null;
  sellerName: string | null;
  summary: string;
  moreCount: number;
  methods: string[];
}

export interface SaleDayGroup {
  key: string;
  label: string;
  totalLabel: string;
  count: number;
  rows: SaleRowData[];
}

export function itemsSummary(items: { description: string; qtyMilli: number; unitLabel: string }[]) {
  return items.map((i) => (i.qtyMilli === 1000 ? i.description : `${formatQty(i.qtyMilli, i.unitLabel)}${i.unitLabel === "u" ? " ×" : ""} ${i.description}`)).join(", ");
}

function Row({ s }: { s: SaleRowData }) {
  const voided = s.status === "VOIDED";
  const who = [s.pet?.name, s.ownerName].filter(Boolean).join(" · ") || "Consumidor final";
  return (
    <li>
      <Link href={`/panel/ventas/${s.id}`} className="group flex items-center gap-3.5 rounded-control px-3 py-3 transition-[background-color,transform] duration-150 hover:bg-sunken active:scale-[0.995]">
        {s.pet ? (
          <PetPhoto species={s.pet.species} photoUrl={s.pet.photoUrl} size="md" />
        ) : (
          <span className="pill-white grid size-11 shrink-0 place-items-center rounded-full text-ink-2" aria-hidden>{s.ownerName ? <UserRound className="size-5" strokeWidth={1.75} /> : <Receipt className="size-5" strokeWidth={1.75} />}</span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`truncate text-[15px] font-semibold leading-snug ${voided ? "text-ink-3 line-through" : ""}`}>{who}</span>
            <span className="tnum text-[12.5px] text-ink-3">{formatSaleNumber(s.number)}</span>
            {voided && <Badge tone="danger">Anulada</Badge>}
            {!voided && s.balanceCents > 0 && <Badge tone="warn">Debe {formatARS(s.balanceCents)}</Badge>}
            {s.source !== "COUNTER" && <Badge tone="apricot">{SALE_SOURCE_LABEL[s.source as SaleSource]}</Badge>}
          </span>
          <span className="block truncate text-[13px] text-ink-3">
            <span className="tnum">{s.timeLabel}</span> · {s.summary}{s.moreCount > 0 && ` y ${s.moreCount} más`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`tnum block text-[16px] font-semibold leading-snug ${voided ? "text-ink-3 line-through" : ""}`}>{formatARS(s.totalCents)}</span>
          <span className="block text-[12.5px] text-ink-3">{s.methods.length ? s.methods.map((m) => PAYMENT_METHOD_LABEL[m as PaymentMethod] ?? m).join(" + ") : s.sellerName ?? "A cuenta"}</span>
        </span>
        <ChevronRight className="hidden size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 sm:block" aria-hidden strokeWidth={1.75} />
      </Link>
    </li>
  );
}

/** Comprobantes agrupados por día con el subtotal de cada jornada. */
export function SalesList({ groups }: { groups: SaleDayGroup[] }) {
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={`sday-${g.key}`} className="glass rounded-card">
          <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 id={`sday-${g.key}`} className="truncate text-[18px] font-medium leading-tight tracking-[-0.02em] first-letter:uppercase">{g.label}</h2>
              <p className="mt-0.5 text-[13px] text-ink-3">{g.count === 1 ? "1 comprobante" : `${g.count} comprobantes`}</p>
            </div>
            <p className="display-num shrink-0 text-[26px]" aria-label={`Total del día ${g.totalLabel}`}><Figure value={g.totalLabel} /></p>
          </header>
          <ul className="divide-y divide-line px-2 py-1.5 sm:px-3">{g.rows.map((s) => <Row key={s.id} s={s} />)}</ul>
        </section>
      ))}
    </div>
  );
}


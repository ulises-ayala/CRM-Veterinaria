import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, CircleCheck } from "lucide-react";
import { ForbiddenError, requirePermission } from "@/server/auth/staff";
import { db } from "@/server/db";
import { getPurchase } from "@/server/services/purchases";
import { Badge } from "@/components/ui/badge";
import { PAYMENT_METHOD_LABEL, type PaymentMethod } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatARS } from "@/lib/money";
import { formatQty, formatSaleNumber } from "@/lib/sales-math";

export const metadata: Metadata = { title: "Compra" };

export default async function PurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nueva?: string }> }) {
  let ctx;
  try {
    ctx = await requirePermission("inventory");
  } catch (e) {
    if (e instanceof ForbiddenError) notFound();
    throw e;
  }
  const { clinicId, clinic } = ctx;
  const { id } = await params;
  const fresh = (await searchParams).nueva === "1";
  const p = await getPurchase(db, clinicId, id);
  if (!p) notFound();
  return (
    <>
      <Link href="/panel/inventario/compras" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden /> Compras
      </Link>
      {fresh && (
        <div role="status" className="rise mb-6 flex items-start gap-3 rounded-control bg-ok-soft px-4 py-3.5 text-ok-ink">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p className="text-sm"><span className="font-semibold">Compra registrada.</span> El stock, los costos y los precios ya están actualizados.</p>
        </div>
      )}
      <header className="mb-8">
        <p className="tnum mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Compra {formatSaleNumber(p.number)} · {formatDate(p.invoiceDate)}</p>
        <h1 className="text-[34px] leading-[1.05] sm:text-[44px]">{p.supplier.name}</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[15px] text-ink-2">
          {p.invoiceNumber && <span>Factura {p.invoiceNumber}</span>}
          {p.balanceCents > 0 ? <Badge tone="warn">Debés {formatARS(p.balanceCents)}</Badge> : <Badge tone="ok">Pagada</Badge>}
          <span className="text-ink-3">Cargada {formatDateTime(p.createdAt, clinic.timezone)}{p.createdBy ? ` por ${p.createdBy.name}` : ""}</span>
        </p>
      </header>

      <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Renglones">
          <ul className="divide-y divide-line/70 border-y border-line">
            {p.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <Link href={`/panel/inventario/productos/${i.product.id}`} className="block truncate text-[15px] font-medium hover:text-brand-700">{i.product.name}</Link>
                  <p className="tnum text-[13px] text-ink-3">
                    {formatQty(i.qtyMilli, i.product.unitLabel)} × {formatARS(i.unitCostCents)}
                    {i.effectiveCostCents !== i.unitCostCents && ` · costo neto ${formatARS(i.effectiveCostCents)}`}
                    {i.newPriceCents ? ` · nuevo precio ${formatARS(i.newPriceCents)}` : ""}
                  </p>
                </div>
                <span className="tnum shrink-0 text-[15px] font-semibold">{formatARS(i.lineTotalCents)}</span>
              </li>
            ))}
          </ul>
          {p.note && <p className="mt-4 text-sm text-ink-2">{p.note}</p>}
        </section>
        <aside aria-label="Totales">
          <dl className="space-y-2.5 text-[15px]">
            <Row label="Suma de renglones" value={formatARS(p.itemsTotalCents)} />
            {p.bonusCents !== 0 && <Row label={p.bonusCents > 0 ? "Bonificación" : "Recargo"} value={`${p.bonusCents > 0 ? "−" : ""}${formatARS(Math.abs(p.bonusCents))}`} hint={p.appliedBonus ? "Descontada del costo" : undefined} />}
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3"><dt className="font-medium">Total factura</dt><dd className="tnum font-display text-[28px] font-semibold leading-none">{formatARS(p.totalCents)}</dd></div>
            <Row label={`Pagado${p.paymentMethod ? ` · ${PAYMENT_METHOD_LABEL[p.paymentMethod as PaymentMethod] ?? p.paymentMethod}` : ""}`} value={formatARS(p.paidCents)} />
            <Row label="Saldo" value={formatARS(p.balanceCents)} strong={p.balanceCents > 0} />
          </dl>
        </aside>
      </div>
    </>
  );
}

function Row({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-2">{label}{hint && <span className="block text-[12px] text-ink-3">{hint}</span>}</dt>
      <dd className={`tnum font-medium ${strong ? "text-warn-ink" : ""}`}>{value}</dd>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, CircleCheck, Receipt, UserRound } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { getSale } from "@/server/services/sales";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { SaleActions } from "@/components/sales/sale-actions";
import { PAYMENT_METHOD_LABEL, SALE_SOURCE_LABEL, SALE_STATUS_LABEL, type PaymentMethod, type SaleSource, type SaleStatus } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { Figure, thClass } from "@/components/charts/panel-kit";
import { cn, fullName } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty, formatSaleNumber } from "@/lib/sales-math";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { clinicId } = await requireStaff();
  const { id } = await params;
  const s = await db.sale.findFirst({ where: { id, clinicId }, select: { number: true } });
  return { title: s ? `Venta ${formatSaleNumber(s.number)}` : "Venta" };
}

export default async function SalePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nueva?: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { id } = await params;
  const fresh = (await searchParams).nueva === "1";
  const sale = await getSale(db, clinicId, id);
  if (!sale) notFound();
  const tz = clinic.timezone;
  const number = formatSaleNumber(sale.number);
  const status = sale.status as SaleStatus;
  const voided = status === "VOIDED";
  const when = formatDateTime(sale.completedAt ?? sale.createdAt, tz);
  const voidedPayments = voided && sale.voidedPayments ? (JSON.parse(sale.voidedPayments) as { method: string; amountCents: number }[]) : [];
  const returned = voidedPayments.reduce((n, p) => n + p.amountCents, 0);

  // Cobros agrupados por medio (la venta se cobra por categoría, pero a la persona le importa el medio).
  const byMethod = new Map<string, number>();
  for (const p of sale.payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amountCents);

  return (
    <>
      <Link href={status === "OPEN" ? "/panel/ventas?vista=pendientes" : "/panel/ventas"} className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden strokeWidth={1.75} /> Ventas
      </Link>

      {fresh && status === "COMPLETED" && (
        <div role="status" className="rise mb-6 flex items-start gap-3 rounded-card border border-ok/25 bg-ok-soft px-5 py-4 text-ok-ink">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden strokeWidth={1.75} />
          <p className="text-sm"><span className="font-semibold">Venta registrada.</span> {sale.balanceCents > 0 ? `Quedaron ${formatARS(sale.balanceCents)} a cuenta.` : "Cobrada y con el stock descontado."} Ya podés imprimir el comprobante.</p>
        </div>
      )}

      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
            {SALE_SOURCE_LABEL[sale.source as SaleSource] ?? "Venta"} · <span className="tnum">{when}</span>
          </p>
          <h1 className="tnum text-[40px] leading-[1] tracking-[-0.025em] sm:text-[52px]">{number}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={voided ? "danger" : status === "OPEN" ? "apricot" : sale.balanceCents > 0 ? "warn" : "ok"} dot>{voided ? "Anulada" : status === "COMPLETED" && sale.balanceCents > 0 ? "Con saldo a cuenta" : SALE_STATUS_LABEL[status]}</Badge>
            {sale.event && <Badge tone="neutral">Atención: {sale.event.eventType.name}</Badge>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[13px] font-medium text-ink-2">Total</p>
          <p className={cn("display-num text-[44px] sm:text-[52px]", voided && "text-ink-3 line-through")}><Figure value={formatARS(sale.totalCents)} mutedClassName={voided ? "" : "text-ink-3"} /></p>
        </div>
      </header>

      <div className="mb-6">
        <SaleActions saleId={sale.id} number={number} status={status} balanceCents={sale.balanceCents} totalLabel={formatARS(sale.totalCents)} canVoid={can(user.role, "void_sale")} />
      </div>

      {voided && (
        <div role="note" className="mb-6 rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-danger-ink">
          <p className="text-sm font-semibold">Venta anulada el {sale.voidedAt ? formatDateTime(sale.voidedAt, tz) : ""}{sale.voidedBy ? ` por ${sale.voidedBy.name}` : ""}.</p>
          <p className="mt-1 text-sm">
            Se devolvió el stock{returned > 0 ? ` y se quitaron ${formatARS(returned)} de cobros (${[...new Set(voidedPayments.map((p) => PAYMENT_METHOD_LABEL[p.method as PaymentMethod] ?? p.method))].join(", ")})` : ""}.
            {sale.voidReason && <> Motivo: {sale.voidReason}.</>}
          </p>
        </div>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="items-h" className="glass min-w-0 rounded-card py-5 sm:py-6">
          <h2 id="items-h" className="mb-3 px-5 text-[20px] font-medium leading-tight tracking-[-0.02em] sm:px-6">Detalle</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[14px]">
              <thead>
                <tr className={cn("border-b border-line", thClass)}>
                  <th className="py-3 pl-5 pr-3 font-semibold sm:pl-6">Ítem</th>
                  <th className="px-3 py-3 text-right font-semibold">Cant.</th>
                  <th className="px-3 py-3 text-right font-semibold">Precio</th>
                  <th className="py-3 pl-3 pr-5 text-right font-semibold sm:pr-6">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sale.items.map((i) => (
                  <tr key={i.id} className="transition-colors hover:bg-sunken">
                    <td className="py-3 pl-5 pr-3 sm:pl-6">
                      <span className="font-medium">{i.description}</span>
                      {i.code && <span className="tnum ml-2 text-[12px] text-ink-3">{i.code}</span>}
                      {i.discountPct > 0 && <span className="ml-2 text-[12px] text-ok-ink">-{i.discountPct}%</span>}
                    </td>
                    <td className="tnum px-3 py-3 text-right">{formatQty(i.qtyMilli, i.unitLabel)}{i.unitLabel === "u" ? "" : ""}</td>
                    <td className="tnum px-3 py-3 text-right">{formatARS(i.unitPriceCents)}</td>
                    <td className="tnum py-3 pl-3 pr-5 text-right font-medium sm:pr-6">{formatARS(i.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mx-5 mt-2 space-y-1.5 border-t border-line pt-4 text-[14px] sm:mx-6 sm:ml-auto sm:max-w-xs">
            {sale.discountCents > 0 && (
              <>
                <div className="flex justify-between"><dt className="text-ink-3">Subtotal</dt><dd className="tnum">{formatARS(sale.subtotalCents)}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-3">Descuento{sale.discountPct ? ` ${sale.discountPct}%` : ""}</dt><dd className="tnum text-ok-ink">-{formatARS(sale.discountCents)}</dd></div>
              </>
            )}
            <div className="flex items-baseline justify-between py-1 text-[16px] font-medium"><dt>Total</dt><dd className="display-num text-[24px]"><Figure value={formatARS(sale.totalCents)} /></dd></div>
            {!voided && status === "COMPLETED" && (
              <>
                <div className="flex justify-between"><dt className="text-ink-3">Cobrado</dt><dd className="tnum">{formatARS(sale.paidCents)}</dd></div>
                {sale.balanceCents > 0 && <div className="flex justify-between font-medium text-warn-ink"><dt>A cuenta</dt><dd className="tnum">{formatARS(sale.balanceCents)}</dd></div>}
              </>
            )}
          </dl>
          {sale.note && <p className="mx-5 mt-5 rounded-control bg-sunken px-4 py-3 text-sm text-ink-2 sm:mx-6"><span className="font-medium">Nota:</span> {sale.note}</p>}
        </section>

        <aside className="space-y-3">
          <section aria-labelledby="who-h" className="glass rounded-card p-5 sm:p-6">
            <h2 id="who-h" className="mb-4 text-[20px] font-medium leading-tight tracking-[-0.02em]">Cliente</h2>
            {sale.owner || sale.pet ? (
              <div className="-mx-2 space-y-1">
                {sale.pet && (
                  <Link href={`/panel/mascotas/${sale.pet.id}`} className="flex items-center gap-3 rounded-control p-2 transition-colors hover:bg-sunken">
                    <PetPhoto species={sale.pet.species} photoUrl={sale.pet.photoUrl} name={sale.pet.name} size="md" />
                    <span className="font-medium">{sale.pet.name}</span>
                  </Link>
                )}
                {sale.owner && (
                  <Link href={`/panel/duenos/${sale.owner.id}`} className="flex items-center gap-3 rounded-control p-2 transition-colors hover:bg-sunken">
                    <span className="pill-white grid size-11 place-items-center rounded-full text-ink-2" aria-hidden><UserRound className="size-5" strokeWidth={1.75} /></span>
                    <span><span className="block font-medium">{fullName(sale.owner)}</span>{sale.owner.phone && <span className="text-[13px] text-ink-3">{sale.owner.phone}</span>}</span>
                  </Link>
                )}
              </div>
            ) : (
              <p className="flex items-center gap-3 text-sm text-ink-2"><span className="pill-white grid size-11 place-items-center rounded-full" aria-hidden><Receipt className="size-5" strokeWidth={1.75} /></span> Consumidor final</p>
            )}
            {(sale.seller || sale.createdBy) && <p className="mt-4 border-t border-line pt-4 text-[13px] text-ink-3">Vendedor: <span className="font-medium text-ink-2">{(sale.seller ?? sale.createdBy)!.name}</span></p>}
          </section>

          {!voided && byMethod.size > 0 && (
            <section aria-labelledby="pay-h" className="glass rounded-card p-5 sm:p-6">
              <h2 id="pay-h" className="mb-2 text-[20px] font-medium leading-tight tracking-[-0.02em]">Cobros</h2>
              <ul className="divide-y divide-line text-[14px]">
                {[...byMethod.entries()].map(([m, c]) => (
                  <li key={m} className="flex justify-between py-2.5"><span>{PAYMENT_METHOD_LABEL[m as PaymentMethod] ?? m}</span><span className="tnum font-medium">{formatARS(c)}</span></li>
                ))}
              </ul>
              <Link href={`/panel/cobros?q=${encodeURIComponent(`Venta ${number}`)}&periodo=6months`} className="mt-3 inline-flex min-h-10 items-center text-[13px] font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">Ver en Cobros</Link>
            </section>
          )}
          <p className="px-1 text-[12.5px] text-ink-3">Comprobante no fiscal: no reemplaza a una factura.</p>
        </aside>
      </div>
    </>
  );
}

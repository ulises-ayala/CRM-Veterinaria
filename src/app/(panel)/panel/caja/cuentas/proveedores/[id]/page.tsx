import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Truck } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { supplierAccount } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AgingBreakdown } from "@/components/caja/aging";
import { LedgerTable, type LedgerView } from "@/components/caja/ledger-table";
import { PayAccountButton } from "@/components/caja/pay-account-button";
import { formatARS } from "@/lib/money";
import { formatDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Cuenta del proveedor" };

export default async function SupplierAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic, user } = await requireStaff();
  if (!can(user.role, "finance")) notFound();
  const { id } = await params;
  const acc = await supplierAccount(db, clinicId, id, clinic.timezone);
  if (!acc) notFound();
  const rows: LedgerView[] = acc.ledger.map((l) => ({ id: l.id, date: l.date, kind: l.kind, amountCents: l.amountCents, balanceCents: l.balanceCents, label: l.label, method: l.method, href: l.purchaseId && l.type === "PURCHASE" ? `/panel/inventario/compras/${l.purchaseId}` : null }));
  return (
    <>
      <Link href="/panel/caja/cuentas/proveedores" className="mb-4 inline-flex items-center gap-1 text-sm text-ink-3 transition-colors hover:text-ink"><ChevronLeft className="size-4" aria-hidden /> Proveedores</Link>
      <PageHeader
        eyebrow="Cuenta del proveedor"
        title={acc.supplier.name}
        description={acc.balanceCents > 0 ? `Le debés ${formatARS(acc.balanceCents)}${acc.oldestDays ? `; la factura más vieja es de hace ${acc.oldestDays} días` : ""}.` : "Estás al día con este proveedor."}
        actions={acc.balanceCents > 0 ? <PayAccountButton kind="supplier" targetId={acc.supplier.id} balanceCents={acc.balanceCents} name={acc.supplier.name} label="Pagar" /> : undefined}
      />
      <div className="space-y-10">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-4">
          {[
            { k: "Deuda actual", v: formatARS(acc.balanceCents), strong: true },
            { k: "Comprado", v: formatARS(acc.totalPurchasedCents) },
            { k: "Pagado", v: formatARS(acc.totalPaidCents) },
            { k: "Facturas con deuda", v: String(acc.open.length) },
          ].map((x) => (
            <div key={x.k}>
              <dt className="text-[12.5px] text-ink-3">{x.k}</dt>
              <dd className={`tnum mt-0.5 ${x.strong ? "font-display text-[28px] font-bold tracking-[-0.02em]" : "text-[18px] font-semibold"}`}>{x.v}</dd>
            </div>
          ))}
        </dl>
        {acc.balanceCents > 0 && (
          <>
            <Section title="Antigüedad de la deuda"><AgingBreakdown aging={acc.aging} /></Section>
            <Section title="Facturas con deuda" description="Los pagos se aplican primero a la más antigua. También podés pagar una puntual.">
              <ul className="divide-y divide-line/70">
                {acc.open.map((o) => (
                  <li key={o.purchaseId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link href={`/panel/inventario/compras/${o.purchaseId}`} className="font-medium underline decoration-line-strong underline-offset-4">Compra N° {o.number}{o.invoiceNumber ? ` · ${o.invoiceNumber}` : ""}</Link>
                      <p className="tnum text-[13px] text-ink-3">{formatDate(o.date)} · total {formatARS(o.totalCents)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={o.days > 60 ? "danger" : o.days > 30 ? "warn" : "neutral"}>{o.days === 0 ? "De hoy" : `Hace ${o.days} d`}</Badge>
                      <span className="tnum text-[16px] font-semibold">{formatARS(o.balanceCents)}</span>
                      <PayAccountButton kind="supplier" targetId={acc.supplier.id} purchaseId={o.purchaseId} balanceCents={o.balanceCents} name={`${acc.supplier.name} · compra N° ${o.number}`} size="sm" variant="secondary" label="Pagar esta" />
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}
        <Section title="Movimientos" description="Cada compra suma a la deuda y cada pago la baja. Los pagos son egresos de la caja.">
          {rows.length === 0 ? <EmptyState icon={<Truck />} title="Sin movimientos" description="Cuando le compres a este proveedor, la compra aparece acá." className="py-10" /> : <LedgerTable rows={rows} debitLabel="Compras" creditLabel="Pagos" />}
        </Section>
      </div>
    </>
  );
}

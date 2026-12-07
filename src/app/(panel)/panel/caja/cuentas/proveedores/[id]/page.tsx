import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Truck } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { supplierAccount } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { AgingBreakdown } from "@/components/caja/aging";
import { Figure, Panel, Stat, StatStrip } from "@/components/charts/panel-kit";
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
      <Link href="/panel/caja/cuentas/proveedores" className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink"><ChevronLeft className="size-4" aria-hidden strokeWidth={1.75} /> Proveedores</Link>
      <PageHeader
        eyebrow="Cuenta del proveedor"
        title={acc.supplier.name}
        description={acc.balanceCents > 0 ? `Le debés ${formatARS(acc.balanceCents)}${acc.oldestDays ? `; la factura más vieja es de hace ${acc.oldestDays} días` : ""}.` : "Estás al día con este proveedor."}
        actions={acc.balanceCents > 0 ? <PayAccountButton kind="supplier" targetId={acc.supplier.id} balanceCents={acc.balanceCents} name={acc.supplier.name} label="Pagar" /> : undefined}
      />
      <div className="space-y-3">
        <StatStrip className="mb-0 sm:grid-cols-4">
          <Stat label="Deuda actual" value={formatARS(acc.balanceCents)} />
          <Stat label="Comprado" value={formatARS(acc.totalPurchasedCents)} />
          <Stat label="Pagado" value={formatARS(acc.totalPaidCents)} />
          <Stat label="Facturas con deuda" value={String(acc.open.length)} />
        </StatStrip>
        {acc.balanceCents > 0 && (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <Panel title="Antigüedad de la deuda"><AgingBreakdown aging={acc.aging} /></Panel>
            <Panel title="Facturas con deuda" description="Los pagos se aplican primero a la más antigua. También podés pagar una puntual." className="px-2 pb-1.5 sm:px-3 sm:pb-1.5" headerClassName="mx-3 mb-2 border-b border-line pb-4">
              <ul className="divide-y divide-line">
                {acc.open.map((o) => (
                  <li key={o.purchaseId} className="flex flex-wrap items-center justify-between gap-3 rounded-control px-3 py-3 transition-colors hover:bg-sunken">
                    <div className="min-w-0">
                      <Link href={`/panel/inventario/compras/${o.purchaseId}`} className="font-medium underline decoration-line-strong underline-offset-4">Compra N° {o.number}{o.invoiceNumber ? ` · ${o.invoiceNumber}` : ""}</Link>
                      <p className="tnum text-[13px] text-ink-3">{formatDate(o.date)} · total {formatARS(o.totalCents)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={o.days > 60 ? "danger" : o.days > 30 ? "warn" : "neutral"}>{o.days === 0 ? "De hoy" : `Hace ${o.days} d`}</Badge>
                      <span className="display-num text-[20px]"><Figure value={formatARS(o.balanceCents)} /></span>
                      <PayAccountButton kind="supplier" targetId={acc.supplier.id} purchaseId={o.purchaseId} balanceCents={o.balanceCents} name={`${acc.supplier.name} · compra N° ${o.number}`} size="sm" variant="secondary" label="Pagar esta" />
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )}
        <Panel title="Movimientos" description="Cada compra suma a la deuda y cada pago la baja. Los pagos son egresos de la caja." className="px-0 pb-1.5 sm:px-0 sm:pb-1.5" headerClassName="mb-2 px-5 sm:px-6">
          {rows.length === 0 ? <EmptyState icon={<Truck strokeWidth={1.75} />} title="Sin movimientos" description="Cuando le compres a este proveedor, la compra aparece acá." className="py-10" /> : <LedgerTable rows={rows} debitLabel="Compras" creditLabel="Pagos" />}
        </Panel>
      </div>
    </>
  );
}

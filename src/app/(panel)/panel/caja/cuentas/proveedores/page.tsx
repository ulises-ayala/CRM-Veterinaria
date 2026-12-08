import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Phone } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { supplierDebts } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { AgingBreakdown } from "@/components/caja/aging";
import { Figure, Panel } from "@/components/charts/panel-kit";
import { AccountsSwitch } from "@/components/caja/accounts-switch";
import { PayAccountButton } from "@/components/caja/pay-account-button";
import { agingBucket } from "@/lib/account-math";
import { formatARS } from "@/lib/money";

export const metadata: Metadata = { title: "Caja · Proveedores" };

export default async function SupplierDebtsPage() {
  const { clinicId, clinic, user } = await requireStaff();
  if (!can(user.role, "finance")) notFound();
  const d = await supplierDebts(db, clinicId, clinic.timezone);
  return (
    <>
      <PageHeader title="Cuentas corrientes" description={d.rows.length === 0 ? "Acá ves cuánto le debés a cada proveedor y lo que vas pagando." : `Le debés ${formatARS(d.totalCents)} a ${d.rows.length === 1 ? "1 proveedor" : `${d.rows.length} proveedores`}.`} />
      <AccountsSwitch active="proveedores" canFinance />
      {d.rows.length === 0 ? (
        <EmptyState icon={<CircleCheck strokeWidth={1.75} />} title="No le debés nada a nadie" description="Cuando cargues una compra sin pagarla completa, el proveedor aparece acá con su deuda." className="glass rounded-card py-16" />
      ) : (
        <div className="space-y-3">
          <section aria-labelledby="total-a-pagar" className="grid gap-3 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]">
            <div className="glass-accent flex min-w-0 flex-col rounded-card p-5 sm:p-6">
              <h2 id="total-a-pagar" className="text-[20px] font-medium leading-tight tracking-[-0.02em]">Total a pagar</h2>
              <p className="display-num mt-auto pt-6 text-[48px] sm:text-[60px]"><Figure value={formatARS(d.totalCents)} mutedClassName="text-ink-2" /></p>
            </div>
            <div className="glass min-w-0 rounded-card p-5 sm:p-6">
              <p className="mb-5 text-[15px] font-medium text-ink-2">Antigüedad desde la fecha de cada factura.</p>
              <AgingBreakdown aging={d.aging} />
            </div>
          </section>
          <Panel title="Proveedores con deuda" description="De mayor a menor." className="px-2 pb-1.5 sm:px-3 sm:pb-1.5" headerClassName="mx-3 mb-2 border-b border-line pb-4">
            <ul className="divide-y divide-line">
              {d.rows.map((r) => (
                <li key={r.supplierId} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control px-3 py-4 transition-colors hover:bg-sunken">
                  <div className="min-w-0 flex-1 basis-48">
                    <Link href={`/panel/caja/cuentas/proveedores/${r.supplierId}`} className="block truncate text-[16px] font-medium underline-offset-4 hover:underline">{r.name}</Link>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3">
                      <span>{r.purchasesCount === 1 ? "1 factura" : `${r.purchasesCount} facturas`} con deuda</span>
                      <Badge tone={({ "0-30": "neutral", "31-60": "warn", "61-90": "warn", "90+": "danger" } as const)[agingBucket(r.oldestDays)]}>{r.oldestDays === 0 ? "De hoy" : `Hace ${r.oldestDays} d`}</Badge>
                      {r.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" aria-hidden strokeWidth={1.75} />{r.phone}</span>}
                    </p>
                  </div>
                  <p className="display-num text-[26px]" aria-label={`Se le debe ${formatARS(r.balanceCents)}`}><Figure value={formatARS(r.balanceCents)} /></p>
                  <PayAccountButton kind="supplier" targetId={r.supplierId} balanceCents={r.balanceCents} name={r.name} size="sm" variant="money" label="Pagar" />
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </>
  );
}

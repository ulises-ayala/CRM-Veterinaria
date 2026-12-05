import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Phone } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { supplierDebts } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { AgingBreakdown } from "@/components/caja/aging";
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
        <EmptyState icon={<CircleCheck />} title="No le debés nada a nadie" description="Cuando cargues una compra sin pagarla completa, el proveedor aparece acá con su deuda." className="py-16" />
      ) : (
        <div className="space-y-10">
          <Section title="Total a pagar" description="Antigüedad desde la fecha de cada factura.">
            <p className="tnum mb-5 font-display text-[44px] font-bold leading-none tracking-[-0.03em]">{formatARS(d.totalCents)}</p>
            <AgingBreakdown aging={d.aging} />
          </Section>
          <Section title="Proveedores con deuda" description="De mayor a menor.">
            <ul className="divide-y divide-line/70">
              {d.rows.map((r) => (
                <li key={r.supplierId} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                  <div className="min-w-0 flex-1 basis-48">
                    <Link href={`/panel/caja/cuentas/proveedores/${r.supplierId}`} className="block truncate text-[16px] font-semibold underline-offset-4 hover:underline">{r.name}</Link>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3">
                      <span>{r.purchasesCount === 1 ? "1 factura" : `${r.purchasesCount} facturas`} con deuda</span>
                      <Badge tone={({ "0-30": "neutral", "31-60": "warn", "61-90": "warn", "90+": "danger" } as const)[agingBucket(r.oldestDays)]}>{r.oldestDays === 0 ? "De hoy" : `Hace ${r.oldestDays} d`}</Badge>
                      {r.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3" aria-hidden />{r.phone}</span>}
                    </p>
                  </div>
                  <p className="tnum text-[22px] font-bold leading-none tracking-[-0.02em]" aria-label={`Se le debe ${formatARS(r.balanceCents)}`}>{formatARS(r.balanceCents)}</p>
                  <PayAccountButton kind="supplier" targetId={r.supplierId} balanceCents={r.balanceCents} name={r.name} size="sm" variant="soft" label="Pagar" />
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </>
  );
}

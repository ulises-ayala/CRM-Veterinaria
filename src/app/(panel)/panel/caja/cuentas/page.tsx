import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, MessageCircle } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { debtors } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { PersonAvatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { AgingBreakdown } from "@/components/caja/aging";
import { Figure, Panel } from "@/components/charts/panel-kit";
import { AccountsSwitch } from "@/components/caja/accounts-switch";
import { PayAccountButton } from "@/components/caja/pay-account-button";
import { agingBucket } from "@/lib/account-math";
import { formatARS } from "@/lib/money";
import { whatsappLink } from "@/lib/format";
import { debtMessage } from "@/lib/messages";

export const metadata: Metadata = { title: "Caja · Deudores" };

const ageTone = (days: number) => ({ "0-30": "neutral", "31-60": "warn", "61-90": "warn", "90+": "danger" } as const)[agingBucket(days)];

export default async function DebtorsPage() {
  const { clinicId, clinic, user } = await requireStaff();
  const d = await debtors(db, clinicId, clinic.timezone);
  const canFinance = can(user.role, "finance");
  return (
    <>
      <PageHeader title="Cuentas corrientes" description={d.rows.length === 0 ? "Acá ves quién te debe plata, hace cuánto, y cobrás o avisás por WhatsApp." : `${d.rows.length === 1 ? "1 cliente te debe" : `${d.rows.length} clientes te deben`} ${formatARS(d.totalCents)} en total.`} />
      <AccountsSwitch active="clientes" canFinance={canFinance} />
      {d.rows.length === 0 ? (
        <EmptyState icon={<CircleCheck strokeWidth={1.75} />} title="Nadie te debe nada" description="Cuando una venta quede a cuenta, el cliente aparece acá con lo que debe y hace cuánto." className="glass rounded-card py-16" />
      ) : (
        <div className="space-y-3">
          <section aria-labelledby="total-a-cobrar" className="grid gap-3 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.5fr)]">
            <div className="glass-accent flex min-w-0 flex-col rounded-card p-5 sm:p-6">
              <h2 id="total-a-cobrar" className="text-[20px] font-medium leading-tight tracking-[-0.02em]">Total a cobrar</h2>
              <p className="display-num mt-auto pt-6 text-[48px] sm:text-[60px]"><Figure value={formatARS(d.totalCents)} mutedClassName="text-ink-2" /></p>
            </div>
            <div className="glass min-w-0 rounded-card p-5 sm:p-6">
              <p className="mb-5 text-[15px] font-medium text-ink-2">Antigüedad desde que se hizo cada venta a cuenta.</p>
              <AgingBreakdown aging={d.aging} />
            </div>
          </section>
          <Panel title="Ranking de deudores" description="De mayor a menor deuda." className="px-2 pb-1.5 sm:px-3 sm:pb-1.5" headerClassName="mx-3 mb-2 border-b border-line pb-4">
            <ol className="divide-y divide-line">
              {d.rows.map((r, i) => {
                const wa = whatsappLink(r.phone, debtMessage({ ownerFirstName: r.firstName, clinicName: clinic.name, amountLabel: formatARS(r.balanceCents), oldestDays: r.oldestDays }));
                return (
                  <li key={r.ownerId} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control px-3 py-4 transition-colors hover:bg-sunken">
                    <span className="tnum w-5 shrink-0 text-[13px] text-ink-3" aria-hidden>{i + 1}</span>
                    <PersonAvatar name={r.name} />
                    <div className="min-w-0 flex-1 basis-48">
                      <Link href={`/panel/caja/cuentas/clientes/${r.ownerId}`} className="block truncate text-[16px] font-medium underline-offset-4 hover:underline">{r.name}</Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3">
                        <span>{r.salesCount === 1 ? "1 venta a cuenta" : `${r.salesCount} ventas a cuenta`}</span>
                        <Badge tone={ageTone(r.oldestDays)}>{r.oldestDays === 0 ? "De hoy" : `Hace ${r.oldestDays} ${r.oldestDays === 1 ? "día" : "días"}`}</Badge>
                      </p>
                    </div>
                    <p className="display-num order-last basis-full text-[26px] sm:order-none sm:basis-auto sm:text-right" aria-label={`Debe ${formatARS(r.balanceCents)}`}><Figure value={formatARS(r.balanceCents)} /></p>
                    <div className="flex items-center gap-1.5">
                      {wa ? (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "max-sm:h-10")}>
                          <MessageCircle className="size-3.5 text-[oklch(0.5_0.14_150)]" aria-hidden strokeWidth={1.75} /> Avisar
                        </a>
                      ) : (
                        <span className={buttonClass("secondary", "sm", "pointer-events-none opacity-50 max-sm:h-10")} title="No tiene teléfono cargado"><MessageCircle className="size-3.5" aria-hidden strokeWidth={1.75} /> Avisar</span>
                      )}
                      <PayAccountButton kind="owner" targetId={r.ownerId} balanceCents={r.balanceCents} name={r.name} size="sm" variant="soft" label="Cobrar" />
                    </div>
                  </li>
                );
              })}
            </ol>
          </Panel>
        </div>
      )}
    </>
  );
}

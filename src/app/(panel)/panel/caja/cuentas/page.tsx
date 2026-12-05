import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, MessageCircle } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { debtors } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { PersonAvatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { AgingBreakdown } from "@/components/caja/aging";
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
        <EmptyState icon={<CircleCheck />} title="Nadie te debe nada" description="Cuando una venta quede a cuenta, el cliente aparece acá con lo que debe y hace cuánto." className="py-16" />
      ) : (
        <div className="space-y-10">
          <Section title="Total a cobrar" description="Antigüedad desde que se hizo cada venta a cuenta.">
            <p className="tnum mb-5 font-display text-[44px] font-bold leading-none tracking-[-0.03em]">{formatARS(d.totalCents)}</p>
            <AgingBreakdown aging={d.aging} />
          </Section>
          <Section title="Ranking de deudores" description="De mayor a menor deuda.">
            <ol className="divide-y divide-line/70">
              {d.rows.map((r, i) => {
                const wa = whatsappLink(r.phone, debtMessage({ ownerFirstName: r.firstName, clinicName: clinic.name, amountLabel: formatARS(r.balanceCents), oldestDays: r.oldestDays }));
                return (
                  <li key={r.ownerId} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                    <span className="tnum w-5 shrink-0 text-[13px] text-ink-3" aria-hidden>{i + 1}</span>
                    <PersonAvatar name={r.name} />
                    <div className="min-w-0 flex-1 basis-48">
                      <Link href={`/panel/caja/cuentas/clientes/${r.ownerId}`} className="block truncate text-[16px] font-semibold underline-offset-4 hover:underline">{r.name}</Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3">
                        <span>{r.salesCount === 1 ? "1 venta a cuenta" : `${r.salesCount} ventas a cuenta`}</span>
                        <Badge tone={ageTone(r.oldestDays)}>{r.oldestDays === 0 ? "De hoy" : `Hace ${r.oldestDays} ${r.oldestDays === 1 ? "día" : "días"}`}</Badge>
                      </p>
                    </div>
                    <p className="tnum order-last basis-full text-[22px] font-bold leading-none tracking-[-0.02em] sm:order-none sm:basis-auto sm:text-right" aria-label={`Debe ${formatARS(r.balanceCents)}`}>{formatARS(r.balanceCents)}</p>
                    <div className="flex items-center gap-1.5">
                      {wa ? (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm")}>
                          <MessageCircle className="size-3.5 text-[oklch(0.5_0.14_150)]" aria-hidden /> Avisar
                        </a>
                      ) : (
                        <span className={buttonClass("secondary", "sm", "pointer-events-none opacity-50")} title="No tiene teléfono cargado"><MessageCircle className="size-3.5" aria-hidden /> Avisar</span>
                      )}
                      <PayAccountButton kind="owner" targetId={r.ownerId} balanceCents={r.balanceCents} name={r.name} size="sm" variant="soft" label="Cobrar" />
                    </div>
                  </li>
                );
              })}
            </ol>
          </Section>
        </div>
      )}
    </>
  );
}

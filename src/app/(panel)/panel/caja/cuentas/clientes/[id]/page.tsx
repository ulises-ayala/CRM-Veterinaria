import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MessageCircle, Printer } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { ownerAccount } from "@/server/services/accounts";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AgingBreakdown } from "@/components/caja/aging";
import { Figure, Panel, Stat, StatStrip } from "@/components/charts/panel-kit";
import { LedgerTable, type LedgerView } from "@/components/caja/ledger-table";
import { PayAccountButton } from "@/components/caja/pay-account-button";
import { formatARS } from "@/lib/money";
import { fullName, whatsappLink } from "@/lib/format";
import { debtMessage } from "@/lib/messages";
import { formatDate } from "@/lib/dates";
import { formatSaleNumber } from "@/lib/sales-math";
import { Wallet } from "lucide-react";

export const metadata: Metadata = { title: "Cuenta corriente" };

export default async function OwnerAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { clinicId, clinic } = await requireStaff();
  const { id } = await params;
  const acc = await ownerAccount(db, clinicId, id, clinic.timezone);
  if (!acc) notFound();
  const name = fullName(acc.owner);
  const wa = acc.balanceCents > 0 ? whatsappLink(acc.owner.phone, debtMessage({ ownerFirstName: acc.owner.firstName, clinicName: clinic.name, amountLabel: formatARS(acc.balanceCents), oldestDays: acc.oldestDays })) : null;
  const rows: LedgerView[] = acc.ledger.map((l) => ({ id: l.id, date: l.date, kind: l.kind, amountCents: l.amountCents, balanceCents: l.balanceCents, label: l.label, method: l.method, href: l.saleId ? `/panel/ventas/${l.saleId}` : null }));
  return (
    <>
      <Link href="/panel/caja/cuentas" className="mb-3 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink"><ChevronLeft className="size-4" aria-hidden strokeWidth={1.75} /> Cuentas corrientes</Link>
      <PageHeader
        eyebrow="Cuenta corriente"
        title={name}
        description={acc.balanceCents > 0 ? `Debe ${formatARS(acc.balanceCents)}${acc.oldestDays ? `, la deuda más vieja es de hace ${acc.oldestDays} días` : ""}.` : "Está al día: no debe nada."}
        actions={
          <>
            <Link href={`/panel/duenos/${acc.owner.id}`} className={buttonClass("ghost", "md")}>Ver ficha</Link>
            <Link href={`/imprimir/cuentas/${acc.owner.id}`} className={buttonClass("secondary", "md")}><Printer className="size-4" aria-hidden strokeWidth={1.75} /> Resumen de cuenta</Link>
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "md")}><MessageCircle className="size-4 text-[oklch(0.5_0.14_150)]" aria-hidden strokeWidth={1.75} /> Avisar</a>}
            {acc.balanceCents > 0 && <PayAccountButton kind="owner" targetId={acc.owner.id} balanceCents={acc.balanceCents} name={name} />}
          </>
        }
      />
      <div className="space-y-3">
        <StatStrip className="mb-0 sm:grid-cols-4">
          <Stat label="Saldo actual" value={formatARS(acc.balanceCents)} />
          <Stat label="Dejado a cuenta" value={formatARS(acc.totalDebitCents)} />
          <Stat label="Pagado" value={formatARS(acc.totalCreditCents)} />
          <Stat label="Ventas con saldo" value={String(acc.open.length)} />
        </StatStrip>
        {acc.balanceCents > 0 && (
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <Panel title="Antigüedad de la deuda">
              <AgingBreakdown aging={acc.aging} />
            </Panel>
            <Panel title="Ventas con saldo" description="Los pagos se aplican primero a la más antigua." className="px-2 pb-1.5 sm:px-3 sm:pb-1.5" headerClassName="mx-3 mb-2 border-b border-line pb-4">
              <ul className="divide-y divide-line">
                {acc.open.map((o) => (
                  <li key={o.saleId} className="flex items-center justify-between gap-4 rounded-control px-3 py-3 transition-colors hover:bg-sunken">
                    <div className="min-w-0">
                      <Link href={`/panel/ventas/${o.saleId}`} className="font-medium underline decoration-line-strong underline-offset-4">Venta {formatSaleNumber(o.number)}</Link>
                      <p className="tnum text-[13px] text-ink-3">{formatDate(o.date)} · total {formatARS(o.totalCents)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={o.days > 60 ? "danger" : o.days > 30 ? "warn" : "neutral"}>{o.days === 0 ? "De hoy" : `Hace ${o.days} d`}</Badge>
                      <span className="display-num text-[20px]"><Figure value={formatARS(o.balanceCents)} /></span>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )}
        <Panel title="Movimientos" description="Cada venta que quedó a cuenta y cada pago, con el saldo después de cada uno." className="px-0 pb-1.5 sm:px-0 sm:pb-1.5" headerClassName="mb-2 px-5 sm:px-6">
          {rows.length === 0 ? (
            <EmptyState icon={<Wallet strokeWidth={1.75} />} title="Sin movimientos de cuenta" description="Si una venta a este cliente queda con saldo, aparece acá." className="py-10" />
          ) : (
            <LedgerTable rows={rows} debitLabel="Debe" creditLabel="Pagó" />
          )}
        </Panel>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { financeSummary, listPaymentClients, listPayments } from "@/server/services/payments";
import { PageHeader } from "@/components/ui/page-header";
import { CajaTabs } from "@/components/caja/caja-tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/format";
import { FinanceFilters } from "@/components/finance/finance-filters";
import { FinanceAnalysis } from "@/components/finance/finance-analysis";
import { NewPaymentButton } from "@/components/finance/payment-dialog";
import { PaymentsList } from "@/components/finance/payments-list";
import { toClientOptions } from "@/components/finance/client-options";
import type { DayGroup, PaymentRowData } from "@/components/finance/payment-meta";
import { PAYMENT_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { centsToInput, formatARS } from "@/lib/money";
import { isPeriodPreset, resolvePeriod, type PeriodPreset } from "@/lib/periods";
import { diffInDays, formatDayName, formatTime, parseDateInput, todayDate, toDateInput, toLocalDateInput } from "@/lib/dates";
import { fullName } from "@/lib/format";

export const metadata: Metadata = { title: "Cobros" };

type SP = { vista?: string; periodo?: string; desde?: string; hasta?: string; categoria?: string; medio?: string; q?: string };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const todayInput = toDateInput(today);
  // El análisis financiero es solo de la administración: se oculta la pestaña y se rechaza la URL.
  const canAnalyze = can(user.role, "finance");
  const view: "movimientos" | "analisis" = sp.vista === "analisis" && canAnalyze ? "analisis" : "movimientos";

  const preset: PeriodPreset = isPeriodPreset(sp.periodo) ? sp.periodo : "month";
  const period = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const category = (PAYMENT_CATEGORIES as readonly string[]).includes(sp.categoria ?? "") ? sp.categoria! : "";
  const method = (PAYMENT_METHODS as readonly string[]).includes(sp.medio ?? "") ? sp.medio! : "";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const filtered = !!(category || method || q);

  const tabHref = (v: string) => {
    const p = new URLSearchParams();
    if (v === "analisis") p.set("vista", "analisis");
    if (sp.periodo) p.set("periodo", sp.periodo);
    if (sp.desde) p.set("desde", sp.desde);
    if (sp.hasta) p.set("hasta", sp.hasta);
    return `/panel/cobros${p.size ? `?${p}` : ""}`;
  };

  const clients = await listPaymentClients(db, clinicId);
  const options = toClientOptions(clients);

  const header = (description: string) => (
    <>
    <CajaTabs canFinance={canAnalyze} />
    <PageHeader
      title="Cobros"
      description={description}
      actions={<NewPaymentButton options={options} today={todayInput} openFromQuery />}
    />
    </>
  );

  const tabs = canAnalyze && (
    <nav aria-label="Vista" className="mb-6 inline-flex gap-0.5 rounded-full bg-sunken p-1">
      {(["movimientos", "analisis"] as const).map((v) => (
        <Link
          key={v}
          href={tabHref(v)}
          replace
          aria-current={view === v ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center rounded-full px-4 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97]",
            view === v ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:text-ink",
          )}
        >
          {v === "movimientos" ? "Movimientos" : "Análisis"}
        </Link>
      ))}
    </nav>
  );

  const filters = (
    <FinanceFilters
      preset={period.preset}
      from={toDateInput(period.from)}
      to={toDateInput(period.to)}
      today={todayInput}
      full={view === "movimientos"}
      category={category}
      method={method}
    />
  );

  if (view === "analisis") {
    const summary = await financeSummary(db, clinicId, { range: { from: period.from, to: period.to }, timeZone: tz });
    return (
      <>
        {header("Cómo viene la plata: ingresos, de dónde vienen y cómo te pagan.")}
        {tabs}
        {filters}
        <FinanceAnalysis s={summary} />
      </>
    );
  }

  const result = await listPayments(db, clinicId, {
    range: { from: period.from, to: period.to },
    category,
    method,
    q,
    timeZone: tz,
  });

  const rows = result.items.map<PaymentRowData>((p) => ({
    id: p.id,
    amountCents: p.amountCents,
    amountLabel: formatARS(p.amountCents),
    amountInput: centsToInput(p.amountCents),
    category: p.category,
    method: p.method,
    description: p.description,
    timeLabel: formatTime(p.paidAt, tz),
    dateInput: toLocalDateInput(p.paidAt, tz),
    petId: p.pet?.id ?? null,
    petName: p.pet?.name ?? null,
    species: p.pet?.species ?? null,
    photoUrl: p.pet?.photoUrl ?? null,
    ownerId: p.owner?.id ?? null,
    ownerName: p.owner ? fullName(p.owner) : null,
  }));

  const byDay = new Map<string, PaymentRowData[]>();
  for (const r of rows) byDay.set(r.dateInput, [...(byDay.get(r.dateInput) ?? []), r]);
  const groups: DayGroup[] = [...byDay.entries()].map(([key, list]) => {
    const date = parseDateInput(key)!;
    const diff = diffInDays(date, today);
    const prefix = diff === 0 ? "Hoy · " : diff === -1 ? "Ayer · " : "";
    return {
      key,
      label: `${prefix}${formatDayName(date)}`,
      totalLabel: formatARS(list.reduce((n, r) => n + r.amountCents, 0)),
      count: list.length,
      rows: list,
    };
  });

  const description =
    result.count === 0
      ? "Registrá cada cobro (atención, petshop, lo que sea) y mirá cómo viene la caja."
      : `${result.count === 1 ? "1 cobro" : `${result.count} cobros`} por ${formatARS(result.totalCents)} en el período${filtered ? " con estos filtros" : ""}.`;

  return (
    <>
      {header(description)}
      {tabs}
      {filters}
      {groups.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={<Wallet />}
            title="No encontramos cobros con esos filtros"
            description="Probá con otro período, sacá algún filtro o buscá por otro nombre."
            className="py-16"
          />
        ) : (
          <EmptyState
            icon={<Wallet />}
            title="Todavía no hay cobros en este período"
            description="Cuando registres el primero, vas a verlo acá agrupado por día, con el subtotal de cada jornada."
            action={<NewPaymentButton options={options} today={todayInput} />}
            className="py-16"
          />
        )
      ) : (
        <>
          <PaymentsList groups={groups} options={options} today={todayInput} canDelete={can(user.role, "delete")} />
          {result.truncated && (
            <p className="mt-8 rounded-control bg-sunken px-4 py-3 text-sm text-ink-2">
              Mostramos los {result.items.length} cobros más recientes de {result.count}. Acotá el período para ver el resto.
            </p>
          )}
        </>
      )}
    </>
  );
}

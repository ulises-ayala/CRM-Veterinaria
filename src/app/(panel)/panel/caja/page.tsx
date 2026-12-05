import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { economicSnapshot } from "@/server/services/cashflow";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/empty-state";
import { BarFill } from "@/components/charts/reveal";
import { PeriodFilters } from "@/components/caja/period-filters";
import { FlowChart } from "@/components/caja/flow-chart";
import { AgingBreakdown } from "@/components/caja/aging";
import { NewExpenseButton } from "@/components/caja/expense-dialog";
import { bucketLabels } from "@/lib/charts";
import { MANUAL_EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatARSWhole as formatARS } from "@/lib/money";
import { isPeriodPreset, resolvePeriod, type PeriodPreset } from "@/lib/periods";
import { formatDate, todayDate, toDateInput } from "@/lib/dates";
import { cn } from "@/lib/format";
import { Wallet } from "lucide-react";
import type { FlowRow } from "@/server/services/cashflow";

export const metadata: Metadata = { title: "Caja · Resumen" };

type SP = { periodo?: string; desde?: string; hasta?: string };

function Breakdown({ title, rows, tone }: { title: string; rows: FlowRow[]; tone: "income" | "expense" }) {
  return (
    <Section title={title} as="h3">
      {rows.length === 0 ? (
        <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Sin movimientos en este período.</p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r, i) => (
            <li key={r.key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px]">
                <span className="min-w-0 truncate font-medium">{r.label}</span>
                <span className="tnum shrink-0"><span className="font-semibold">{formatARS(r.amountCents)}</span> <span className="text-ink-3">· {Math.round(r.share * 100)}%</span></span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-sunken">
                <BarFill ratio={rows[0].share ? r.share / rows[0].share : 0} delay={i * 0.04} className={tone === "income" ? "rounded-full bg-brand-600" : "rounded-full bg-apricot"} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export default async function CajaResumenPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  if (!can(user.role, "finance")) redirect("/panel/caja/diaria");
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const preset: PeriodPreset = isPeriodPreset(sp.periodo) ? sp.periodo : "6months";
  const period = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const snap = await economicSnapshot(db, clinicId, { range: { from: period.from, to: period.to }, timeZone: tz });
  const f = snap.flow;
  const suppliers = await db.supplier.findMany({ where: { clinicId, active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  const empty = f.incomeCount === 0 && f.expenseCount === 0 && snap.receivableCents === 0 && snap.payableCents === 0;
  const rangeLabel = `${formatDate(period.from)} al ${formatDate(period.to)}`;
  const points = f.series.map((p) => {
    const l = bucketLabels(p.start, p.end, f.granularity);
    return { key: p.key, axisLabel: l.axis, fullLabel: l.full, incomeCents: p.incomeCents, expenseCents: p.expenseCents };
  });

  return (
    <>
      <PageHeader
        title="Caja"
        description="Cuánto entró, cuánto salió y cuánto vale hoy el negocio: lo que te deben, lo que debés y la mercadería."
        actions={<NewExpenseButton categories={[...MANUAL_EXPENSE_CATEGORIES]} suppliers={suppliers} today={toDateInput(today)} />}
      />
      <PeriodFilters preset={period.preset} defaultPreset="6months" from={toDateInput(period.from)} to={toDateInput(period.to)} today={toDateInput(today)} />

      {empty ? (
        <EmptyState icon={<Wallet />} title="Todavía no hay movimientos en este período" description="Cuando registres cobros, egresos o ventas a cuenta, acá ves la posición del negocio." className="py-16" />
      ) : (
        <div className="space-y-12">
          <section aria-labelledby="posicion" className="night-scope rounded-card bg-night p-6 text-night-fg sm:p-8">
            <p id="posicion" className="text-[13px] font-medium text-night-fg-2">Posición económica · {rangeLabel}</p>
            <p className={cn("tnum mt-2 font-display text-[44px] font-bold leading-none tracking-[-0.03em] sm:text-[60px]", snap.baseCents < 0 && "text-apricot")}>{formatARS(snap.baseCents)}</p>
            <p className="mt-3 max-w-xl text-[14px] text-night-fg-2">Resultado de caja + lo que te deben los clientes − lo que le debés a los proveedores. Con la mercadería a costo, el negocio vale <span className="tnum font-semibold text-night-fg">{formatARS(snap.withStockCents)}</span>.</p>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-night-2 pt-6 sm:grid-cols-4">
              {[
                { k: "Resultado de caja", v: f.netCents, d: `Ingresos ${formatARS(f.incomeCents)} − egresos ${formatARS(f.expenseCents)}`, sign: true },
                { k: "A cobrar", v: snap.receivableCents, d: snap.debtorsCount === 1 ? "1 cliente con deuda" : `${snap.debtorsCount} clientes con deuda`, href: "/panel/caja/cuentas" },
                { k: "A pagar", v: -snap.payableCents, d: snap.suppliersWithDebt === 1 ? "1 proveedor con deuda" : `${snap.suppliersWithDebt} proveedores con deuda`, href: "/panel/caja/cuentas/proveedores", neg: true },
                { k: "Stock a costo", v: snap.stockCents, d: `${snap.stockProducts} productos con control de stock`, href: "/panel/inventario/stock" },
              ].map((x) => (
                <div key={x.k} className="min-w-0">
                  <dt className="text-[12.5px] text-night-fg-2">{x.k}</dt>
                  <dd className="tnum mt-1 text-[22px] font-semibold leading-tight">{x.neg && x.v !== 0 ? "−" : ""}{formatARS(Math.abs(x.v) === x.v ? x.v : x.sign ? x.v : -x.v)}</dd>
                  <dd className="mt-0.5 text-[12.5px] text-night-fg-2">{x.href ? <Link href={x.href} className="underline underline-offset-4 hover:text-night-fg">{x.d}</Link> : x.d}</dd>
                </div>
              ))}
            </dl>
          </section>

          <Section title="Ingresos vs egresos" description={`${f.granularity === "month" ? "Por mes" : "Por día"} · ${rangeLabel}`}>
            <FlowChart points={points} summary={`Ingresos y egresos ${f.granularity === "month" ? "por mes" : "por día"} del ${rangeLabel}: ingresos ${formatARS(f.incomeCents)}, egresos ${formatARS(f.expenseCents)}, resultado ${formatARS(f.netCents)}.`} />
          </Section>

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <Breakdown title="Ingresos por medio de pago" rows={f.incomeByMethod} tone="income" />
            <Breakdown title="Egresos por medio de pago" rows={f.expenseByMethod} tone="expense" />
            <Breakdown title="Ingresos por concepto" rows={f.incomeByCategory} tone="income" />
            <Breakdown title="Egresos por concepto" rows={f.expenseByCategory} tone="expense" />
          </div>

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
            <Section title="Antigüedad de lo que te deben" description="Desde que se hizo la venta a cuenta." action={<Link href="/panel/caja/cuentas" className="text-[13px] font-medium underline underline-offset-4">Ver deudores</Link>}>
              {snap.receivableCents > 0 ? <AgingBreakdown aging={snap.receivableAging} /> : <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Nadie te debe nada. Todo al día.</p>}
            </Section>
            <Section title="Antigüedad de lo que debés" description="Desde la fecha de la factura." action={<Link href="/panel/caja/cuentas/proveedores" className="text-[13px] font-medium underline underline-offset-4">Ver proveedores</Link>}>
              {snap.payableCents > 0 ? <AgingBreakdown aging={snap.payableAging} /> : <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">No le debés nada a ningún proveedor.</p>}
            </Section>
          </div>
        </div>
      )}
    </>
  );
}

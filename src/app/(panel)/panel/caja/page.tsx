import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { economicSnapshot } from "@/server/services/cashflow";
import { PageHeader } from "@/components/ui/page-header";
import { Figure, Panel, noteClass } from "@/components/charts/panel-kit";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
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
    <Panel title={title} as="h3">
      {rows.length === 0 ? (
        <p className={noteClass}>Sin movimientos en este período.</p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((r, i) => (
            <li key={r.key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[14px]">
                <span className="min-w-0 truncate font-medium">{r.label}</span>
                <span className="tnum shrink-0"><span className="font-semibold">{formatARS(r.amountCents)}</span> <span className="text-ink-3">· {Math.round(r.share * 100)}%</span></span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
                <BarFill ratio={rows[0].share ? r.share / rows[0].share : 0} delay={i * 0.04} className={tone === "income" ? "rounded-full bg-night" : "rounded-full bg-brand-300"} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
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
        <EmptyState icon={<Wallet strokeWidth={1.75} />} title="Todavía no hay movimientos en este período" description="Cuando registres cobros, egresos o ventas a cuenta, acá ves la posición del negocio." className="glass rounded-card py-16" />
      ) : (
        <div className="space-y-3">
          <section aria-labelledby="posicion" className="glass-accent rounded-card p-6 sm:p-8">
            <p id="posicion" className="text-[13px] font-medium text-ink-2">Posición económica · {rangeLabel}</p>
            <p className={cn("display-num mt-3 text-[48px] sm:text-[68px]", snap.baseCents < 0 && "text-danger-ink")}><Figure value={formatARS(snap.baseCents)} mutedClassName={snap.baseCents < 0 ? "opacity-60" : "text-ink-2"} /></p>
            <p className="mt-4 max-w-xl text-[14px] text-ink-2">Resultado de caja + lo que te deben los clientes − lo que le debés a los proveedores. Con la mercadería a costo, el negocio vale <span className="tnum font-semibold text-ink">{formatARS(snap.withStockCents)}</span>.</p>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-ink/10 pt-6 sm:grid-cols-4">
              {[
                { k: "Resultado de caja", v: f.netCents, d: `Ingresos ${formatARS(f.incomeCents)} − egresos ${formatARS(f.expenseCents)}`, sign: true },
                { k: "A cobrar", v: snap.receivableCents, d: snap.debtorsCount === 1 ? "1 cliente con deuda" : `${snap.debtorsCount} clientes con deuda`, href: "/panel/caja/cuentas" },
                { k: "A pagar", v: -snap.payableCents, d: snap.suppliersWithDebt === 1 ? "1 proveedor con deuda" : `${snap.suppliersWithDebt} proveedores con deuda`, href: "/panel/caja/cuentas/proveedores", neg: true },
                { k: "Stock a costo", v: snap.stockCents, d: `${snap.stockProducts} productos con control de stock`, href: "/panel/inventario/stock" },
              ].map((x) => (
                <div key={x.k} className="min-w-0">
                  <dt className="text-[12.5px] font-medium text-ink-2">{x.k}</dt>
                  <dd className="display-num mt-1.5 text-[26px]">{x.neg && x.v !== 0 ? "−" : ""}{formatARS(Math.abs(x.v) === x.v ? x.v : x.sign ? x.v : -x.v)}</dd>
                  <dd className="mt-1 text-[12.5px] text-ink-2">{x.href ? <Link href={x.href} className="underline decoration-ink/30 underline-offset-4 hover:text-ink hover:decoration-ink">{x.d}</Link> : x.d}</dd>
                </div>
              ))}
            </dl>
          </section>

          <Panel title="Ingresos vs egresos" description={`${f.granularity === "month" ? "Por mes" : "Por día"} · ${rangeLabel}`}>
            <FlowChart points={points} summary={`Ingresos y egresos ${f.granularity === "month" ? "por mes" : "por día"} del ${rangeLabel}: ingresos ${formatARS(f.incomeCents)}, egresos ${formatARS(f.expenseCents)}, resultado ${formatARS(f.netCents)}.`} />
          </Panel>

          <div className="grid gap-3 lg:grid-cols-2">
            <Breakdown title="Ingresos por medio de pago" rows={f.incomeByMethod} tone="income" />
            <Breakdown title="Egresos por medio de pago" rows={f.expenseByMethod} tone="expense" />
            <Breakdown title="Ingresos por concepto" rows={f.incomeByCategory} tone="income" />
            <Breakdown title="Egresos por concepto" rows={f.expenseByCategory} tone="expense" />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="Antigüedad de lo que te deben" description="Desde que se hizo la venta a cuenta." action={<Link href="/panel/caja/cuentas" className={buttonClass("secondary", "sm", "max-sm:h-10")}>Ver deudores</Link>}>
              {snap.receivableCents > 0 ? <AgingBreakdown aging={snap.receivableAging} /> : <p className={noteClass}>Nadie te debe nada. Todo al día.</p>}
            </Panel>
            <Panel title="Antigüedad de lo que debés" description="Desde la fecha de la factura." action={<Link href="/panel/caja/cuentas/proveedores" className={buttonClass("secondary", "sm", "max-sm:h-10")}>Ver proveedores</Link>}>
              {snap.payableCents > 0 ? <AgingBreakdown aging={snap.payableAging} /> : <p className={noteClass}>No le debés nada a ningún proveedor.</p>}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}

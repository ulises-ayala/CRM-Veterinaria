import type { Metadata } from "next";
import { TrendingDown } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { listExpenses, listSupplierOptions } from "@/server/services/expenses";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PeriodFilters } from "@/components/caja/period-filters";
import { NewExpenseButton } from "@/components/caja/expense-dialog";
import { ExpensesList } from "@/components/caja/expenses-list";
import type { ExpenseDayGroup, ExpenseRowData } from "@/components/caja/expense-meta";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABEL,
  FRONTDESK_EXPENSE_CATEGORIES,
  MANUAL_EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
} from "@/lib/constants";
import { centsToInput, formatARS } from "@/lib/money";
import { isPeriodPreset, resolvePeriod, type PeriodPreset } from "@/lib/periods";
import { diffInDays, formatDayName, formatTime, parseDateInput, todayDate, toDateInput, toLocalDateInput } from "@/lib/dates";

export const metadata: Metadata = { title: "Caja · Egresos" };

type SP = { periodo?: string; desde?: string; hasta?: string; concepto?: string; medio?: string; q?: string };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const todayInput = toDateInput(today);
  const admin = can(user.role, "finance");
  // Quien no administra solo ve (y carga) los gastos chicos de hoy: sueldos, alquiler e impuestos son de la administración.
  const preset: PeriodPreset = admin ? (isPeriodPreset(sp.periodo) ? sp.periodo : "month") : "today";
  const period = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(sp.concepto ?? "") ? sp.concepto! : "";
  const method = (PAYMENT_METHODS as readonly string[]).includes(sp.medio ?? "") ? sp.medio! : "";
  const q = (sp.q ?? "").trim().slice(0, 60);
  const filtered = !!(category || method || q);
  const allowed = admin ? [...MANUAL_EXPENSE_CATEGORIES] : [...FRONTDESK_EXPENSE_CATEGORIES];

  const [result, suppliers] = await Promise.all([
    listExpenses(db, clinicId, { range: { from: period.from, to: period.to }, category, method, q, timeZone: tz, onlyCategories: admin ? undefined : FRONTDESK_EXPENSE_CATEGORIES }),
    admin ? listSupplierOptions(db, clinicId) : Promise.resolve([]),
  ]);

  const rows = result.items.map<ExpenseRowData>((e) => ({
    id: e.id,
    amountLabel: formatARS(e.amountCents),
    amountInput: centsToInput(e.amountCents),
    category: e.category,
    method: e.method,
    description: e.description,
    timeLabel: formatTime(e.paidAt, tz),
    dateInput: toLocalDateInput(e.paidAt, tz),
    supplierId: e.supplier?.id ?? null,
    supplierName: e.supplier?.name ?? null,
    purchaseNumber: e.purchase?.number ?? null,
    locked: !!e.purchaseId || e.category === "SUPPLIER",
  }));
  const byDay = new Map<string, ExpenseRowData[]>();
  for (const r of rows) byDay.set(r.dateInput, [...(byDay.get(r.dateInput) ?? []), r]);
  const totalByDay = new Map<string, number>();
  for (const e of result.items) totalByDay.set(toLocalDateInput(e.paidAt, tz), (totalByDay.get(toLocalDateInput(e.paidAt, tz)) ?? 0) + e.amountCents);
  const groups: ExpenseDayGroup[] = [...byDay.entries()].map(([key, list]) => {
    const date = parseDateInput(key)!;
    const diff = diffInDays(date, today);
    return { key, label: `${diff === 0 ? "Hoy · " : diff === -1 ? "Ayer · " : ""}${formatDayName(date)}`, totalLabel: formatARS(totalByDay.get(key) ?? 0), count: list.length, rows: list };
  });

  const description =
    result.count === 0
      ? "Alquiler, sueldos, insumos, pagos a proveedores: registrá todo lo que sale de la caja."
      : `${result.count === 1 ? "1 egreso" : `${result.count} egresos`} por ${formatARS(result.totalCents)} ${admin ? "en el período" : "hoy"}${filtered ? " con estos filtros" : ""}.`;

  return (
    <>
      <PageHeader title="Egresos" description={admin ? description : `${description} Acá ves los gastos chicos de hoy.`} actions={<NewExpenseButton categories={allowed} suppliers={suppliers} today={todayInput} todayOnly={!admin} openFromQuery />} />
      {admin ? (
        <PeriodFilters
          preset={period.preset}
          defaultPreset="month"
          from={toDateInput(period.from)}
          to={toDateInput(period.to)}
          today={todayInput}
          search="Buscar por descripción o proveedor…"
          selects={[
            { param: "concepto", label: "Concepto", allLabel: "Todos los conceptos", value: category, options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: EXPENSE_CATEGORY_LABEL[c] })) },
            { param: "medio", label: "Medio de pago", allLabel: "Todos los medios", value: method, options: PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] })) },
          ]}
        />
      ) : (
        <div className="mb-6" />
      )}
      {groups.length === 0 ? (
        <EmptyState
          icon={<TrendingDown strokeWidth={1.75} />}
          title={filtered ? "No encontramos egresos con esos filtros" : admin ? "Todavía no hay egresos en este período" : "Hoy no se registraron egresos"}
          description={filtered ? "Probá con otro período o sacá algún filtro." : "Cuando cargues el primero, lo ves acá agrupado por día, con el subtotal de cada jornada."}
          action={filtered ? undefined : <NewExpenseButton categories={allowed} suppliers={suppliers} today={todayInput} todayOnly={!admin} />}
          className="glass rounded-card py-16"
        />
      ) : (
        <>
          <ExpensesList groups={groups} categories={allowed} suppliers={suppliers} today={todayInput} canEdit={admin} />
          {result.truncated && (
            <p className="glass mt-3 rounded-card px-5 py-4 text-sm text-ink-2">Mostramos los {result.items.length} egresos más recientes de {result.count}. Acotá el período para ver el resto.</p>
          )}
        </>
      )}
    </>
  );
}

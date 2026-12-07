import type { Metadata } from "next";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { currentShift, listClosures, movementsByMethod } from "@/server/services/cash";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { ClosureForm } from "@/components/caja/closure-form";
import { NewExpenseButton } from "@/components/caja/expense-dialog";
import { NewPaymentButton } from "@/components/finance/payment-dialog";
import { FRONTDESK_EXPENSE_CATEGORIES, MANUAL_EXPENSE_CATEGORIES, PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { formatARS } from "@/lib/money";
import { dayRange, formatDateTime, todayDate, toDateInput } from "@/lib/dates";
import { cn } from "@/lib/format";
import { Figure, PanelGroup, thClass } from "@/components/charts/panel-kit";
import { Landmark } from "lucide-react";

export const metadata: Metadata = { title: "Caja · Caja diaria" };

function ByMethod({ title, data, total, sign }: { title: string; data: Record<string, number>; total: number; sign: "+" | "−" }) {
  return (
    <div className="glass min-w-0 rounded-card p-5 sm:p-6">
      <h3 className="text-[15px] font-medium text-ink-2">{title}</h3>
      <p className="display-num mt-2 text-[34px]">{sign === "−" && total > 0 ? "−" : ""}<Figure value={formatARS(total)} /></p>
      <dl className="mt-4 divide-y divide-line text-[14px]">
        {PAYMENT_METHODS.map((m) => (
          <div key={m} className={cn("flex justify-between py-2", !data[m] && "text-ink-3")}>
            <dt>{PAYMENT_METHOD_LABEL[m]}</dt>
            <dd className="tnum font-medium">{formatARS(data[m] ?? 0)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default async function DailyCashPage() {
  const { clinicId, clinic, user } = await requireStaff();
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const admin = can(user.role, "finance");
  const now = new Date();
  const [day, shift, closures] = await Promise.all([
    movementsByMethod(db, clinicId, new Date(dayRange(today, tz).start.getTime() - 1), now),
    currentShift(db, clinicId, tz, now),
    listClosures(db, clinicId, 20),
  ]);
  const todayInput = toDateInput(today);
  return (
    <>
      <PageHeader
        title="Caja diaria"
        description="Lo que entró y salió hoy por medio de pago, y el arqueo del efectivo para cerrar el turno."
        actions={
          <>
            <NewPaymentButton today={todayInput} label="Registrar cobro" variant="secondary" />
            <NewExpenseButton categories={admin ? [...MANUAL_EXPENSE_CATEGORIES] : [...FRONTDESK_EXPENSE_CATEGORIES]} today={todayInput} todayOnly={!admin} variant="secondary" />
          </>
        }
      />
      <div className="space-y-12">
        <PanelGroup title="Hoy" description={`${day.incomeCount} cobros y ${day.expenseCount} egresos desde las 00:00.`}>
          {day.incomeCount + day.expenseCount === 0 ? (
            <EmptyState icon={<Landmark strokeWidth={1.75} />} title="Todavía no hay movimientos hoy" description="Los cobros y egresos que registres hoy aparecen acá, separados por medio de pago." className="glass rounded-card py-12" />
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              <ByMethod title="Ingresos" data={day.income} total={day.incomeCents} sign="+" />
              <ByMethod title="Egresos" data={day.expense} total={day.expenseCents} sign="−" />
              <div className="glass-accent flex min-w-0 flex-col rounded-card p-5 sm:p-6">
                <h3 className="text-[15px] font-medium text-ink-2">Resultado del día</h3>
                <p className={cn("display-num mt-2 text-[44px] sm:text-[52px]", day.incomeCents - day.expenseCents < 0 && "text-danger-ink")}><Figure value={formatARS(day.incomeCents - day.expenseCents)} mutedClassName={day.incomeCents - day.expenseCents < 0 ? "opacity-60" : "text-ink-2"} /></p>
                <p className="mt-auto pt-4 text-[13px] text-ink-2">Ingresos menos egresos, de todos los medios de pago.</p>
              </div>
            </div>
          )}
        </PanelGroup>

        <PanelGroup title="Cerrar caja" description={shift.sinceIsClosure ? `Turno abierto desde el cierre del ${formatDateTime(shift.since, tz)}.` : "Todavía no hay cierres: cuenta desde las 00:00 de hoy."}>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="glass min-w-0 rounded-card p-5 sm:p-6">
              <h3 className="text-[15px] font-medium text-ink-2">Efectivo esperado</h3>
              <p className="display-num mt-2 text-[48px] sm:text-[56px]"><Figure value={formatARS(shift.expectedCents)} /></p>
              <dl className="mt-5 divide-y divide-line text-[14px]">
                <div className="flex justify-between py-2"><dt>Fondo inicial</dt><dd className="tnum font-medium">{formatARS(shift.openingCents)}</dd></div>
                <div className="flex justify-between py-2"><dt>+ Cobros en efectivo</dt><dd className="tnum font-medium">{formatARS(shift.cashIncomeCents)}</dd></div>
                <div className="flex justify-between py-2"><dt>− Egresos en efectivo</dt><dd className="tnum font-medium">{formatARS(shift.cashExpenseCents)}</dd></div>
              </dl>
              <p className="mt-4 rounded-control bg-sunken px-4 py-3 text-[13px] text-ink-2">Solo efectivo: transferencias, tarjetas y Mercado Pago no pasan por el cajón.</p>
            </div>
            <div className="glass min-w-0 rounded-card p-5 sm:p-6"><ClosureForm expectedCents={shift.expectedCents} openingCents={shift.openingCents} canEditOpening={admin} /></div>
          </div>
        </PanelGroup>

        <PanelGroup title="Cierres anteriores" description="El historial de arqueos, con quién cerró y la diferencia.">
          {closures.length === 0 ? (
            <EmptyState icon={<CircleCheck strokeWidth={1.75} />} title="Todavía no se cerró ninguna caja" description="Cuando cierres la primera, queda guardada acá con el efectivo esperado, el contado y la diferencia." className="glass rounded-card py-12" />
          ) : (
            <div className="glass overflow-hidden rounded-card">
              <ul className="divide-y divide-line px-5 sm:hidden">
                {closures.map((c) => (
                  <li key={c.id} className="py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="tnum text-[14.5px] font-medium">{formatDateTime(c.closedAt, tz)}</p>
                      {c.differenceCents === 0 ? <Badge tone="ok">Sin diferencia</Badge> : <Badge tone={c.differenceCents < 0 ? "danger" : "warn"}>{c.differenceCents < 0 ? "Faltan" : "Sobran"} {formatARS(Math.abs(c.differenceCents))}</Badge>}
                    </div>
                    <p className="tnum mt-1 text-[13px] text-ink-3">Esperado {formatARS(c.expectedCents)} · contado {formatARS(c.countedCents)} · {c.closedBy?.name ?? "—"}</p>
                    {c.note && <p className="mt-1 text-[13px] text-ink-2">{c.note}</p>}
                  </li>
                ))}
              </ul>
              <table className="hidden w-full text-left text-[14px] sm:table">
                <thead>
                  <tr className={cn("border-b border-line", thClass)}>
                    <th scope="col" className="py-3.5 pl-6 font-semibold">Cierre</th>
                    <th scope="col" className="py-3.5 text-right font-semibold">Esperado</th>
                    <th scope="col" className="py-3.5 text-right font-semibold">Contado</th>
                    <th scope="col" className="py-3.5 text-right font-semibold">Diferencia</th>
                    <th scope="col" className="py-3.5 pl-6 font-semibold">Cerró</th>
                    <th scope="col" className="py-3.5 pr-6 font-semibold">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {closures.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-sunken">
                      <td className="tnum py-3 pl-6">{formatDateTime(c.closedAt, tz)}</td>
                      <td className="tnum py-3 text-right">{formatARS(c.expectedCents)}</td>
                      <td className="tnum py-3 text-right">{formatARS(c.countedCents)}</td>
                      <td className="py-3 text-right">
                        {c.differenceCents === 0 ? <Badge tone="ok">Sin diferencia</Badge> : <Badge tone={c.differenceCents < 0 ? "danger" : "warn"}><TriangleAlert className="size-3" aria-hidden strokeWidth={1.75} />{c.differenceCents < 0 ? "−" : "+"}{formatARS(Math.abs(c.differenceCents))}</Badge>}
                      </td>
                      <td className="py-3 pl-6">{c.closedBy?.name ?? "—"}</td>
                      <td className="max-w-[16rem] truncate py-3 pr-6 text-ink-2" title={c.note ?? undefined}>{c.note ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PanelGroup>
      </div>
    </>
  );
}

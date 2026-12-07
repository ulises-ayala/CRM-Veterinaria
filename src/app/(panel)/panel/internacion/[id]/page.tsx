import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, Mail } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { db } from "@/server/db";
import { getStayDetail, loadPendingDoses } from "@/server/services/stay-queries";
import { dischargePreview } from "@/server/services/stays";
import { posCatalog } from "@/server/services/catalog";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Section } from "@/components/ui/section";
import { Figure } from "@/components/charts/panel-kit";
import { DoseList } from "@/components/stays/dose-list";
import { StayActions, PrintLink, type StayPerms } from "@/components/stays/stay-actions";
import { ChargesButton, SendReportButton, StopOrderButton } from "@/components/stays/stay-small-actions";
import { VitalsChart } from "@/components/stays/vitals-chart";
import { ENTRY_ICON, KIND_ICON } from "@/components/stays/meta";
import {
  APPETITE_LABEL,
  HYDRATION_LABEL,
  KENNEL_AREA_LABEL,
  MUCOUS_LABEL,
  ORDER_ROUTE_LABEL,
  PAIN_LABEL,
  STAY_ENTRY_KIND_LABEL,
  STAY_ENTRY_KINDS,
  STAY_KIND_LABEL,
  STAY_STATUS_LABEL,
  type KennelArea,
  type OrderRoute,
  type StayEntryKind,
  type StayKind,
} from "@/lib/constants";
import { addDays, formatDate, formatDateTime, formatTime, toDateInput, todayDate, toLocalTimeInput } from "@/lib/dates";
import { fullName, plural } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { formatQty } from "@/lib/sales-math";
import { canStay, scheduleTimes, stayDayNumber, vitalsAlerts } from "@/lib/stays";

export const metadata: Metadata = { title: "Estadía" };

const nf = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

export default async function StayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { clinicId, clinic, user } = await requireStaff();
  const stay = await getStayDetail(db, clinicId, id);
  if (!stay) notFound();
  const tz = clinic.timezone;
  const now = new Date();
  const today = todayDate(tz, now);
  const kind = stay.kind as StayKind;
  const active = stay.status === "ACTIVE";
  const reserved = stay.status === "RESERVED";
  const done = stay.status === "DISCHARGED";
  const Icon = KIND_ICON[kind];

  const perms: StayPerms = {
    entryKinds: STAY_ENTRY_KINDS.filter((k) => active && canStay(user.role, kind, "entry", k)),
    allowVitals: canStay(user.role, kind, "entry", "VITALS"),
    orders: canStay(user.role, kind, "orders"),
    discharge: canStay(user.role, kind, "discharge"),
    edit: canStay(user.role, kind, "discharge") && (active || reserved),
    cancel: canStay(user.role, kind, "cancel") && (active || reserved),
  };

  const [doses, kennels, staff, rates, drugs, catalog, preview] = await Promise.all([
    active ? loadPendingDoses(db, clinicId, now, stay.id) : Promise.resolve([]),
    db.kennel.findMany({ where: { clinicId, active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { stays: { where: { status: "ACTIVE" }, select: { id: true, pet: { select: { name: true } } } } } }),
    db.staffUser.findMany({ where: { clinicId, role: { in: ["ADMIN", "VET"] } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.product.findMany({ where: { clinicId, kind: "SERVICE", active: true, priceMode: "FIXED" }, orderBy: { name: "asc" }, select: { id: true, name: true, priceCents: true } }),
    perms.orders ? db.product.findMany({ where: { clinicId, kind: "PRODUCT", active: true }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 300 }) : Promise.resolve([]),
    active ? posCatalog(db, clinicId) : Promise.resolve([]),
    active ? dischargePreview(db, clinicId, stay.id, now) : Promise.resolve(null),
  ]);

  const owner = stay.owner ?? stay.pet.owners[0]?.owner ?? null;
  const lastVit = stay.entries.find((e) => e.temperatureC != null || e.heartRate != null || e.respRate != null || e.painScore != null);
  const alerts = active && lastVit ? vitalsAlerts({ temperatureC: lastVit.temperatureC, painScore: lastVit.painScore, appetite: stay.entries.find((e) => e.appetite)?.appetite }) : [];
  const points = [...stay.entries].filter((e) => e.temperatureC != null || e.heartRate != null || e.respRate != null).map((e) => ({ at: e.at.getTime(), temperatureC: e.temperatureC, heartRate: e.heartRate, respRate: e.respRate }));
  const kennelOptions = kennels.map((k) => ({ id: k.id, name: k.name, area: k.area, size: k.size, occupiedBy: k.stays[0]?.pet.name ?? null }));
  const orders = stay.orders;
  const activeOrders = orders.filter((o) => o.active);
  const items = stay.sale?.status === "OPEN" ? stay.sale.items : done && stay.sale ? stay.sale.items : [];
  const saleOpen = stay.sale?.status === "OPEN";
  const summaryItems = [
    stay.reason ? ["Motivo", stay.reason] : null,
    stay.diagnosis ? ["Diagnóstico", stay.diagnosis] : null,
    stay.responsible ? ["Responsable", stay.responsible.name] : null,
    stay.foodPlan ? ["Plan de comida", stay.foodPlan] : null,
    stay.belongings ? ["Pertenencias", stay.belongings] : null,
    stay.emergencyContact ? ["Contacto de emergencia", stay.emergencyContact] : null,
    stay.notes ? ["Notas", stay.notes] : null,
  ].filter((x): x is string[] => !!x);

  return (
    <div className="space-y-3">
      <div className="glass rounded-card p-5 sm:p-7">
        <Link href="/panel/internacion" className="-ml-1 mb-5 inline-flex min-h-10 items-center gap-1.5 rounded-full px-1 text-sm text-ink-2 hover:text-ink sm:min-h-0"><ArrowLeft className="size-4" aria-hidden strokeWidth={1.75} /> Internación</Link>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <PetPhoto species={stay.pet.species} photoUrl={stay.pet.photoUrl} name={stay.pet.name} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="truncate text-[38px] leading-none sm:text-[48px]"><Link href={`/panel/mascotas/${stay.pet.id}`} className="hover:underline">{stay.pet.name}</Link></h1>
                <Badge tone={kind === "HOSPITALIZATION" ? "info" : "apricot"}><Icon className="size-3" aria-hidden /> {STAY_KIND_LABEL[kind]}</Badge>
                <Badge tone={active ? "ok" : reserved ? "warn" : "neutral"}>{STAY_STATUS_LABEL[stay.status as keyof typeof STAY_STATUS_LABEL]}</Badge>
              </div>
              <p className="mt-2 text-[15px] text-ink-2">
                {owner ? <Link href={`/panel/duenos/${owner.id}`} className="hover:underline">{fullName(owner)}</Link> : "Sin dueño"}
                {stay.kennel ? ` · ${stay.kennel.name} (${KENNEL_AREA_LABEL[stay.kennel.area as KennelArea]})` : " · Sin jaula"}
                {active && <> · <span className="tnum font-semibold">Día {stayDayNumber(stay.admittedAt, now, tz)}</span></>}
              </p>
              <p className="tnum mt-0.5 text-[13px] text-ink-3">
                {reserved ? "Ingresa" : "Ingresó"} {formatDateTime(stay.admittedAt, tz)}
                {stay.expectedDischargeAt && ` · salida prevista ${formatDate(stay.expectedDischargeAt)}`}
                {stay.dischargedAt && ` · alta ${formatDateTime(stay.dischargedAt, tz)}`}
              </p>
            </div>
          </div>
          {(active || reserved) && (
            <StayActions
              stay={{
                id: stay.id,
                kind,
                status: stay.status,
                petName: stay.pet.name,
                hasOwner: !!stay.ownerId,
                kennelId: stay.kennelId,
                expectedDate: stay.expectedDischargeAt ? toDateInput(stay.expectedDischargeAt) : null,
                reason: stay.reason,
                diagnosis: stay.diagnosis,
                responsibleId: stay.responsibleId,
                dailyRateProductId: stay.dailyRateProductId,
                foodPlan: stay.foodPlan,
                belongings: stay.belongings,
                emergencyContact: stay.emergencyContact,
                notes: stay.notes,
              }}
              perms={perms}
              kennels={kennelOptions}
              staff={staff}
              rates={rates}
              drugs={drugs}
              todayInput={toDateInput(today)}
              nowTime={toLocalTimeInput(now, tz)}
            />
          )}
        </div>
        {summaryItems.length > 0 && (
          <section aria-label="Resumen" className="mt-6 border-t border-line pt-5">
            <dl className="grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              {summaryItems.map(([k, v]) => (
                <div key={k}><dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{k}</dt><dd className="mt-1 text-[15px]">{v}</dd></div>
              ))}
            </dl>
          </section>
        )}
      </div>

      {alerts.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-card border border-danger/25 bg-danger-soft px-5 py-4 text-sm text-danger-ink">
          <AlertTriangle className="size-4 shrink-0" aria-hidden strokeWidth={1.75} />
          <span className="font-semibold">Atención:</span> {alerts.map((a) => a.label).join(" · ")}
        </div>
      )}
      {stay.status === "CANCELLED" && <p className="glass rounded-card px-5 py-4 text-sm text-ink-2">Estadía cancelada{stay.cancelReason ? `: ${stay.cancelReason}` : "."}</p>}
      {reserved && (
        <p className="glass-accent flex items-center gap-2 rounded-card px-5 py-4 text-sm"><CalendarClock className="size-4" aria-hidden strokeWidth={1.75} /> Reserva para el {formatDateTime(stay.admittedAt, tz)}. Cuando llegue, tocá “Ingresar ahora”.</p>
      )}

      {done && (
        <Section className="glass rounded-card p-5 sm:p-6" title="Informe de alta" eyebrow={kind === "HOSPITALIZATION" ? "Epicrisis" : "Comprobante de estadía"} action={<div className="flex flex-wrap gap-2"><PrintLink href={`/imprimir/internacion/${stay.id}`}>{kind === "HOSPITALIZATION" ? "Imprimir informe" : "Imprimir comprobante"}</PrintLink>{perms.discharge && <SendReportButton stayId={stay.id} hasEmail={!!owner?.email} />}</div>}>
          <dl className="grid gap-5 sm:grid-cols-2">
            {[["Diagnóstico", stay.dischargeDiagnosis], ["Tratamiento", stay.dischargeTreatment], ["Evolución", stay.dischargeEvolution], [kind === "HOSPITALIZATION" ? "Indicaciones para la casa" : "Recomendaciones", stay.homeInstructions]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k as string}><dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{k}</dt><dd className="mt-1 whitespace-pre-line text-[15px]">{v}</dd></div>
            ))}
          </dl>
          {stay.followUpDate && <p className="mt-4 text-sm text-ink-2">Control posterior: <span className="tnum font-semibold">{formatDate(stay.followUpDate)}</span></p>}
          {stay.notifications.length > 0 && (
            <p className="mt-3 flex items-center gap-2 text-[13px] text-ink-3"><Mail className="size-3.5" aria-hidden strokeWidth={1.75} /> Enviado al dueño el {formatDateTime(stay.notifications[0].sentAt, tz)}.</p>
          )}
          {stay.sale && <p className="mt-3 flex items-center gap-2 text-sm text-ink-2"><CheckCircle2 className="size-4 text-ok-ink" aria-hidden strokeWidth={1.75} /> Cobro: <span className="tnum font-semibold">{formatARS(stay.sale.totalCents)}</span>{stay.sale.balanceCents > 0 && <span> · <Link href={`/panel/ventas/${stay.sale.id}`} className="underline">{formatARS(stay.sale.balanceCents)} en cuenta corriente</Link></span>}</p>}
        </Section>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-3">
          {active && (
            <Section className="glass rounded-card p-5 sm:p-6" title="Dosis pendientes" eyebrow="Checklist" description={activeOrders.length === 0 ? undefined : `${plural(doses.filter((d) => d.state === "OVERDUE").length, "atrasada", "atrasadas")} · se muestran las de las próximas horas.`}>
              <DoseList doses={doses} now={now.getTime()} timeZone={tz} canGive={perms.orders} emptyText={activeOrders.length === 0 ? "Todavía no hay indicaciones. Agregá una con el botón Indicación." : "Todo al día: no hay dosis pendientes en las próximas horas."} />
            </Section>
          )}

          {orders.length > 0 && (
            <Section className="glass rounded-card p-5 sm:p-6" title="Indicaciones" eyebrow="Tratamiento">
              <ul className="-mx-2 divide-y divide-line">
                {orders.map((o) => {
                  const given = o.administrations.filter((a) => a.givenAt).length;
                  const upcoming = o.active ? scheduleTimes({ startsAt: o.startsAt, everyHours: o.everyHours, from: now, to: addDays(now, 1), endsAt: o.endsAt })[0] : null;
                  return (
                    <li key={o.id} className="flex flex-wrap items-center gap-3 px-2 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{o.drug} <span className="font-normal text-ink-2">· {o.dose} · {ORDER_ROUTE_LABEL[o.route as OrderRoute] ?? o.route} · cada {o.everyHours} h</span></p>
                        <p className="tnum text-[13px] text-ink-3">{plural(given, "dosis dada", "dosis dadas")}{o.active ? (upcoming ? ` · próxima ${formatTime(upcoming, tz)}` : "") : " · suspendida"}{o.notes ? ` · ${o.notes}` : ""}</p>
                      </div>
                      {active && o.active && perms.orders && <StopOrderButton stayId={stay.id} orderId={o.id} drug={o.drug} />}
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          <Section className="glass rounded-card p-5 sm:p-6"
            title="Evolución"
            eyebrow="Historial clínico"
            description={stay.entries.length === 0 ? undefined : `${plural(stay.entries.length, "anotación", "anotaciones")}, la más reciente primero.`}
          >
            {stay.entries.length === 0 ? (
              <p className="rounded-control bg-sunken px-4 py-3.5 text-sm text-ink-2">Todavía no hay anotaciones. Usá “Nueva evolución” para registrar signos vitales, medicación o cómo comió.</p>
            ) : (
              <EntryList entries={stay.entries} render={(e) => {
                  const EIcon = ENTRY_ICON[e.kind as StayEntryKind] ?? ENTRY_ICON.NOTE;
                  const vit = [
                    e.temperatureC != null ? `${nf(e.temperatureC)} °C` : null,
                    e.heartRate != null ? `${e.heartRate} lpm` : null,
                    e.respRate != null ? `${e.respRate} rpm` : null,
                    e.weightKg != null ? `${nf(e.weightKg)} kg` : null,
                    e.painScore != null ? `Dolor: ${PAIN_LABEL[e.painScore] ?? e.painScore}` : null,
                    e.mucous ? `Mucosas ${(MUCOUS_LABEL as Record<string, string>)[e.mucous]?.toLowerCase() ?? e.mucous}` : null,
                    e.hydration ? `Hidratación ${(HYDRATION_LABEL as Record<string, string>)[e.hydration]?.toLowerCase() ?? e.hydration}` : null,
                    e.appetite ? `Apetito: ${(APPETITE_LABEL as Record<string, string>)[e.appetite]?.toLowerCase() ?? e.appetite}` : null,
                  ].filter(Boolean) as string[];
                  return (
                    <li key={e.id} className="flex gap-3">
                      <span className="pill-white mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-ink-2"><EIcon className="size-4" aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] text-ink-3"><span className="font-semibold text-ink-2">{STAY_ENTRY_KIND_LABEL[e.kind as StayEntryKind] ?? e.kind}</span> · <span className="tnum">{formatDateTime(e.at, tz)}</span>{e.author ? ` · ${e.author.name}` : ""}{e.visibleToOwner ? " · visible para el dueño" : ""}</p>
                        {vit.length > 0 && <p className="tnum mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">{vit.map((v) => <span key={v}>{v}</span>)}</p>}
                        {e.text && <p className="mt-1 whitespace-pre-line text-[15px] text-ink">{e.text}</p>}
                      </div>
                    </li>
                  );
                }} />
            )}
          </Section>

        </div>
        <div className="min-w-0 space-y-3">
          <Section className="glass rounded-card p-5 sm:p-6" title="Signos vitales" eyebrow="Curva">
            <VitalsChart points={points} timeZone={tz} />
          </Section>

          {(active || done) && (
            <Section className="glass rounded-card p-5 sm:p-6"
              title="Cargos"
              eyebrow="Cuenta del cliente"
              action={active && canStay(user.role, kind, "charges") ? <ChargesButton stayId={stay.id} petName={stay.pet.name} catalog={catalog} items={saleOpen ? stay.sale!.items.filter((i) => i.productId).map((i) => ({ productId: i.productId, qtyMilli: i.qtyMilli, unitPriceCents: i.unitPriceCents, discountPct: i.discountPct, description: i.description })) : []} /> : undefined}
            >
              {active && preview ? (
                <div>
                  <ul className="divide-y divide-line text-sm">
                    {preview.rate && (
                      <li className="flex items-baseline justify-between gap-3 py-2.5">
                        <span>{preview.rate.name}<span className="block text-[12.5px] text-ink-3">{preview.nights} {preview.nights === 1 ? "noche" : "noches"} × {formatARS(preview.rate.unitPriceCents)} si salís hoy</span></span>
                        <span className="tnum font-semibold">{formatARS(preview.rate.totalCents)}</span>
                      </li>
                    )}
                    {preview.items.map((i, idx) => (
                      <li key={idx} className="flex items-baseline justify-between gap-3 py-2.5">
                        <span className="min-w-0 truncate">{i.description} {i.qtyMilli !== 1000 && <span className="text-ink-3">× {formatQty(i.qtyMilli, i.unitLabel)}</span>}</span>
                        <span className="tnum font-semibold">{formatARS(i.lineTotalCents)}</span>
                      </li>
                    ))}
                    {!preview.rate && preview.items.length === 0 && <li className="py-2.5 text-ink-3">Todavía no hay cargos. Los productos que cargues y la tarifa diaria se cobran al dar el alta.</li>}
                  </ul>
                  {preview.totalCents > 0 && <p className="mt-2 flex items-baseline justify-between rounded-control bg-sunken px-4 py-3"><span className="font-medium">Total estimado</span><span className="display-num text-[30px]"><Figure value={formatARS(preview.totalCents)} /></span></p>}
                  <p className="mt-2 text-[12.5px] text-ink-3">La tarifa cuenta noches de calendario (mínimo 1). Nada se cobra ni descuenta stock hasta el alta.</p>
                </div>
              ) : items.length > 0 ? (
                <ul className="divide-y divide-line text-sm">
                  {items.map((i) => (
                    <li key={i.id} className="flex items-baseline justify-between gap-3 py-2.5"><span className="truncate">{i.description}</span><span className="tnum font-semibold">{formatARS(i.lineTotalCents)}</span></li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-3">Sin cargos.</p>
              )}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

const RECENT_ENTRIES = 8;

/** Las últimas anotaciones a la vista; las anteriores, plegadas (una internación larga junta decenas de dosis). */
function EntryList<T extends { id: string }>({ entries, render }: { entries: T[]; render: (e: T) => React.ReactNode }) {
  const recent = entries.slice(0, RECENT_ENTRIES);
  const older = entries.slice(RECENT_ENTRIES);
  return (
    <>
      <ol className="space-y-4">{recent.map(render)}</ol>
      {older.length > 0 && (
        <details className="group mt-5">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-control px-2 py-1.5 -mx-2 text-sm font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Ver {older.length === 1 ? "1 anotación anterior" : `${older.length} anotaciones anteriores`}</span>
            <span className="hidden group-open:inline">Ocultar anteriores</span>
          </summary>
          <ol className="mt-4 space-y-4">{older.map(render)}</ol>
        </details>
      )}
    </>
  );
}

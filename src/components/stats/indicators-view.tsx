import Link from "next/link";
import { AlertTriangle, ArrowUpRight, ChartColumn, MessageCircle } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PetPhoto } from "@/components/ui/pet-photo";
import { Badge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Panel, PanelGroup } from "@/components/charts/panel-kit";
import { formatDate } from "@/lib/dates";
import { formatARSWhole } from "@/lib/money";
import { deltaOf, ratio } from "@/lib/stats";
import type { Indicators, TopProduct } from "@/server/services/stats";
import { KpiTile, DeltaLine } from "./kpi-tile";
import { RankBars, type RankBarItem } from "./rank-bars";
import { TrendChart } from "./trend-chart";

const n = (v: number) => v.toLocaleString("es-AR");
const pct = (r: number) => `${(r * 100).toLocaleString("es-AR", { maximumFractionDigits: 0 })}%`;
const qtyLabel = (t: TopProduct) => `${(t.qtyMilli / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} ${t.unitLabel}`;

/** Las secciones de Indicadores. Todo es un dato ya calculado: acá solo se arma la pantalla (grillas de paneles de vidrio). */
export function IndicatorsView({ ind }: { ind: Indicators }) {
  const versus = `${formatDate(ind.previous.from)} – ${formatDate(ind.previous.to)}`;
  const { people, visits, health, sales } = ind;
  const zoneItems: RankBarItem[] = people.byZone.map((z) => ({
    key: z.label,
    label: z.label,
    value: z.value,
    valueLabel: n(z.value),
    sub: pct(ratio(z.value, people.patientsAlive)),
    muted: z.label === "Otros" || z.label === "Sin dato",
  }));
  const catItems: RankBarItem[] = visits.byCategory.map((c) => ({ key: c.key, label: c.label, value: c.count, valueLabel: n(c.count), sub: pct(ratio(c.count, visits.total.cur)) }));
  const appt = visits.appointments;

  return (
    <div className="space-y-12">
      {/* ── Clientes y pacientes ── */}
      <PanelGroup title="Clientes y pacientes" description="Quiénes son, dónde viven y cómo crece la clínica.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile label="Clientes activos" value={n(people.activeClients)} footnote="Con al menos una mascota viva." />
          <KpiTile
            label="Pacientes vivos"
            value={n(people.patientsAlive)}
            footnote={people.bySpecies.length ? people.bySpecies.slice(0, 4).map((s) => `${s.label} ${n(s.count)}`).join(" · ") : "Todavía no hay pacientes."}
          />
          <KpiTile label="Clientes nuevos" value={n(people.newClients.cur)}>
            <DeltaLine delta={deltaOf(people.newClients.cur, people.newClients.prev)} versus={versus} />
          </KpiTile>
          <KpiTile label="Pacientes nuevos" value={n(people.newPatients.cur)}>
            <DeltaLine delta={deltaOf(people.newPatients.cur, people.newPatients.prev)} versus={versus} />
          </KpiTile>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <Panel
            as="h3"
            title="Pacientes por zona"
            description={<>Según el barrio del dueño principal.{people.zoneTotal > 1 && <> Hay {n(people.zoneTotal)} zonas distintas.</>}</>}
          >
            <RankBars items={zoneItems} ariaLabel="Pacientes por zona" empty="Todavía no hay pacientes cargados." />
            {people.byZone.some((z) => z.label === "Sin dato") && (
              <p className="mt-5 border-t border-line pt-4 text-[13px] text-ink-3">
                Cargá el barrio en la ficha de cada dueño para que este mapa sea más fiel.
              </p>
            )}
          </Panel>
          <div className="grid min-w-0 gap-3">
            <div className="glass min-w-0 rounded-card p-5 sm:p-6">
              <TrendChart title="Clientes nuevos por mes" points={people.evolution.map((e) => ({ key: e.key, label: e.label, fullLabel: e.fullLabel, value: e.newClients }))} one="cliente nuevo" many="clientes nuevos" />
            </div>
            <div className="glass min-w-0 rounded-card p-5 sm:p-6">
              <TrendChart title="Visitas por mes" points={people.evolution.map((e) => ({ key: e.key, label: e.label, fullLabel: e.fullLabel, value: e.visits }))} one="visita" many="visitas" />
            </div>
          </div>
        </div>
      </PanelGroup>

      {/* ── Visitas y turnos ── */}
      <PanelGroup title="Visitas y turnos" description="Lo que se atendió en el período y cómo respondieron los turnos.">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="grid gap-3 sm:grid-cols-2 lg:order-2">
            <KpiTile label="Atenciones" value={n(visits.total.cur)}>
              <DeltaLine delta={deltaOf(visits.total.cur, visits.total.prev)} versus={versus} />
            </KpiTile>
            <KpiTile label="Turnos" value={n(appt.total)}>
              <DeltaLine delta={deltaOf(appt.total, appt.prevTotal)} versus={versus} />
            </KpiTile>
            <KpiTile label="Atendidos" value={appt.total ? pct(ratio(appt.done, appt.total)) : "—"} footnote={`${n(appt.done)} de ${n(appt.total)} turnos`} />
            <KpiTile
              label="No vinieron o cancelaron"
              value={appt.total ? pct(ratio(appt.noShow + appt.cancelled, appt.total)) : "—"}
              footnote={`${n(appt.noShow)} no vinieron · ${n(appt.cancelled)} cancelados`}
            />
          </div>
          <Panel as="h3" title="Atenciones por categoría" className="lg:order-1">
            <RankBars items={catItems} ariaLabel="Atenciones por categoría" empty="No hay atenciones registradas en este período." />
          </Panel>
        </div>
      </PanelGroup>

      {/* ── Vacunas y desparasitaciones ── */}
      <PanelGroup title="Vacunas y desparasitaciones" description="Lo aplicado en el período y lo que está atrasado hoy.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile label="Vacunas aplicadas" value={n(health.vaccines.cur)}>
            <DeltaLine delta={deltaOf(health.vaccines.cur, health.vaccines.prev)} versus={versus} />
          </KpiTile>
          <KpiTile label="Desparasitaciones" value={n(health.deworming.cur)}>
            <DeltaLine delta={deltaOf(health.deworming.cur, health.deworming.prev)} versus={versus} />
          </KpiTile>
          <KpiTile
            label="Vencidos hoy"
            value={n(health.overdue.total)}
            tone={health.overdue.total > 0 ? "danger" : undefined}
            footnote={`${n(health.overdue.vaccines)} vacunas · ${n(health.overdue.deworming)} desparasitaciones`}
          />
          <Link
            href="/panel/estadisticas?vista=reportes&reporte=vencidos"
            className="group glass flex min-w-0 flex-col justify-between gap-4 rounded-card p-5 text-sm text-ink-2 transition-colors hover:bg-white/80"
          >
            <span className="flex items-start justify-between gap-3">
              <span>Mirá el detalle de cada vencido con el contacto del dueño.</span>
              <span aria-hidden className="pill-white grid size-10 shrink-0 place-items-center rounded-full text-ink transition-transform duration-200 ease-snap group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
                <ArrowUpRight className="size-[18px]" strokeWidth={1.75} />
              </span>
            </span>
            <span className="font-medium text-ink underline decoration-line-strong underline-offset-4 group-hover:decoration-ink">Abrir el reporte de vencidos</span>
          </Link>
        </div>

        {health.overdue.total === 0 ? (
          <p className="glass mt-3 rounded-card px-5 py-4 text-sm text-ink-2">No hay vacunas ni desparasitaciones vencidas. Todo al día.</p>
        ) : (
          <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
            <Panel as="h3" title="Ranking de vencidos por tipo">
              <RankBars
                items={health.overdue.byType.map((t) => ({ key: t.label, label: t.label, value: t.value, valueLabel: n(t.value) }))}
                ariaLabel="Vencidos por tipo de vacuna o desparasitación"
              />
            </Panel>
            <Panel as="h3" title="Los más atrasados" headerClassName="mb-2">
              <ul className="-mx-2 divide-y divide-line">
                {health.overdue.longest.map((r) => (
                  <li key={r.reminderId} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control px-2 py-3">
                    <PetPhoto species={r.species} photoUrl={r.photoUrl} name={r.petName} size="md" />
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="truncate text-[15px] font-semibold">
                        <Link href={`/panel/mascotas/${r.petId}`} className="underline-offset-4 hover:underline">{r.petName}</Link>
                        <span className="font-normal text-ink-3"> · {r.title}</span>
                      </p>
                      <p className="truncate text-[13px] text-ink-3">
                        {r.ownerId ? <Link href={`/panel/duenos/${r.ownerId}`} className="hover:underline">{r.ownerName}</Link> : "Sin dueño"}
                        {r.phone && <span className="tnum"> · {r.phone}</span>}
                      </p>
                    </div>
                    <Badge tone="danger" className="tnum">
                      <AlertTriangle className="size-3" aria-hidden strokeWidth={1.75} /> Hace {r.days === 1 ? "1 día" : `${n(r.days)} días`}
                    </Badge>
                    {r.waHref && (
                      <a href={r.waHref} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "max-sm:h-10")} aria-label={`Avisar a ${r.ownerName ?? "el dueño"} por WhatsApp`}>
                        <MessageCircle className="size-3.5" aria-hidden strokeWidth={1.75} /> Avisar
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        )}
      </PanelGroup>

      {/* ── Ventas ── */}
      {sales && (
        <PanelGroup title="Ventas" description="Ventas cobradas, sin las anuladas.">
          <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr]">
            <KpiTile label="Ingresos por ventas" value={formatARSWhole(sales.revenue.cur)} hero>
              <DeltaLine delta={deltaOf(sales.revenue.cur, sales.revenue.prev)} versus={versus} money />
            </KpiTile>
            <KpiTile label="Tickets" value={n(sales.tickets.cur)}>
              <DeltaLine delta={deltaOf(sales.tickets.cur, sales.tickets.prev)} versus={versus} />
            </KpiTile>
            <KpiTile label="Ticket promedio" value={formatARSWhole(sales.average.cur)}>
              <DeltaLine delta={deltaOf(sales.average.cur, sales.average.prev)} versus={versus} money />
            </KpiTile>
          </div>
          {sales.tickets.cur === 0 ? (
            <div className="glass mt-3 rounded-card">
              <EmptyState icon={<ChartColumn strokeWidth={1.75} />} title="No hubo ventas en este período" description="Probá con otro período o cargá una venta desde Ventas." className="py-10" />
            </div>
          ) : (
            <div className="mt-3 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
              <Panel as="h3" title="Más vendidos por ingresos">
                <RankBars
                  items={sales.topByRevenue.map((t) => ({ key: t.key, label: t.name, value: t.revenueCents, valueLabel: formatARSWhole(t.revenueCents) }))}
                  ariaLabel="Productos más vendidos por ingresos"
                />
              </Panel>
              <Panel as="h3" title="Más vendidos por cantidad">
                <RankBars
                  items={sales.topByQty.map((t) => ({ key: t.key, label: t.name, value: t.qtyMilli, valueLabel: qtyLabel(t) }))}
                  ariaLabel="Productos más vendidos por cantidad"
                />
              </Panel>
              <Panel as="h3" title="Ventas por rubro" className="lg:col-span-2 xl:col-span-1">
                <RankBars
                  items={sales.byRubro.map((r) => ({ key: r.label, label: r.label, value: r.value, valueLabel: formatARSWhole(r.value), sub: pct(ratio(r.value, sales.byRubro.reduce((s, x) => s + x.value, 0))), muted: r.label === "Otros" || r.label === "Sin rubro" }))}
                  ariaLabel="Ventas por rubro"
                />
              </Panel>
            </div>
          )}
        </PanelGroup>
      )}
    </div>
  );
}

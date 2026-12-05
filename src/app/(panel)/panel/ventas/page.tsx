import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, Phone, Plus, Receipt } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { listPendingSales, listSales, salesSummary } from "@/server/services/sales";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { SalesFilters } from "@/components/sales/sales-filters";
import { SalesList, itemsSummary, type SaleDayGroup, type SaleRowData } from "@/components/sales/sales-list";
import { PendingList, type PendingRow } from "@/components/sales/pending-list";
import { cn, fullName } from "@/lib/format";
import { formatARS } from "@/lib/money";
import { isPeriodPreset, resolvePeriod, type PeriodPreset } from "@/lib/periods";
import { diffInDays, formatDayName, formatTime, parseDateInput, todayDate, toDateInput, toLocalDateInput } from "@/lib/dates";

export const metadata: Metadata = { title: "Ventas" };

type SP = { vista?: string; periodo?: string; desde?: string; hasta?: string; q?: string; estado?: string; vendedor?: string };

function agoLabel(from: Date, now: Date) {
  const min = Math.max(Math.round((now.getTime() - from.getTime()) / 60_000), 0);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export default async function SalesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const todayInput = toDateInput(today);
  const view: "comprobantes" | "pendientes" = sp.vista === "pendientes" ? "pendientes" : "comprobantes";

  const [pending, staff] = await Promise.all([
    listPendingSales(db, clinicId),
    db.staffUser.findMany({ where: { clinicId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const tabs = (
    <nav aria-label="Vista" className="mb-6 inline-flex gap-0.5 rounded-full bg-sunken p-1">
      {(["comprobantes", "pendientes"] as const).map((v) => (
        <Link
          key={v}
          href={v === "pendientes" ? "/panel/ventas?vista=pendientes" : "/panel/ventas"}
          replace
          aria-current={view === v ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center gap-2 rounded-full px-4 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-snap active:scale-[0.97]",
            view === v ? "bg-surface text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:text-ink",
          )}
        >
          {v === "comprobantes" ? "Comprobantes" : "Pendientes de cobro"}
          {v === "pendientes" && pending.length > 0 && <span className="tnum grid h-5 min-w-5 place-items-center rounded-full bg-apricot px-1.5 text-[11px] font-semibold text-apricot-ink">{pending.length}</span>}
        </Link>
      ))}
    </nav>
  );

  const actions = (
    <>
      <Link href="/panel/ventas/nueva?preventa=1" className={buttonClass("secondary", "md")}><Phone className="size-4" aria-hidden /> Nueva preventa</Link>
      <Link href="/panel/ventas/nueva" className={buttonClass("primary", "md")}><Plus className="size-4" aria-hidden /> Nueva venta</Link>
    </>
  );

  if (view === "pendientes") {
    const now = new Date();
    const rows: PendingRow[] = pending.map((s) => ({
      id: s.id,
      number: s.number,
      source: s.source,
      totalCents: s.totalCents,
      summary: itemsSummary(s.items.slice(0, 3)),
      moreCount: Math.max(s.items.length - 3, 0),
      ownerName: s.owner ? fullName(s.owner) : null,
      pet: s.pet,
      eventLabel: s.event ? s.event.eventType.name : null,
      sellerName: (s.seller ?? s.createdBy)?.name ?? null,
      note: s.note,
      ago: agoLabel(s.createdAt, now),
    }));
    const total = pending.reduce((n, s) => n + s.totalCents, 0);
    return (
      <>
        <PageHeader
          title="Ventas"
          description={pending.length ? `${pending.length === 1 ? "1 pendiente" : `${pending.length} pendientes`} de cobro por ${formatARS(total)}. Cuando el cliente se va, cobralos desde acá.` : "Las comandas de la consulta y las preventas esperan acá hasta que se cobran."}
          actions={actions}
        />
        {tabs}
        {rows.length === 0 ? (
          <EmptyState
            icon={<ClipboardList />}
            title="No hay nada pendiente de cobro"
            description="Cuando un veterinario cargue productos o servicios en una atención, o armes una preventa, aparece acá lista para cobrar."
            action={<Link href="/panel/ventas/nueva?preventa=1" className={buttonClass("secondary", "md")}><Phone className="size-4" aria-hidden /> Nueva preventa</Link>}
            className="py-16"
          />
        ) : (
          <PendingList rows={rows} />
        )}
      </>
    );
  }

  const preset: PeriodPreset = isPeriodPreset(sp.periodo) ? sp.periodo : "month";
  const period = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const q = (sp.q ?? "").trim().slice(0, 60);
  const status = sp.estado === "saldo" || sp.estado === "anuladas" ? sp.estado : "";
  const sellerId = staff.some((s) => s.id === sp.vendedor) ? sp.vendedor! : "";
  const filtered = !!(q || status || sellerId);
  const range = { from: period.from, to: period.to };

  const showSellers = can(user.role, "finance");
  const [result, summary] = await Promise.all([
    listSales(db, clinicId, { range, q, sellerId, timeZone: tz, status: status === "anuladas" ? "VOIDED" : status === "saldo" ? "COMPLETED" : undefined, onlyWithBalance: status === "saldo" }),
    salesSummary(db, clinicId, range, tz),
  ]);

  const rows = result.items.map<SaleRowData & { day: string }>((s) => ({
    id: s.id,
    number: s.number,
    status: s.status,
    source: s.source,
    timeLabel: formatTime(s.completedAt ?? s.createdAt, tz),
    day: toLocalDateInput(s.completedAt ?? s.createdAt, tz),
    totalCents: s.totalCents,
    balanceCents: s.balanceCents,
    ownerName: s.owner ? fullName(s.owner) : null,
    pet: s.pet,
    sellerName: s.seller?.name ?? null,
    summary: itemsSummary(s.items.slice(0, 2)),
    moreCount: Math.max(s._count.items - 2, 0),
    methods: [...new Set(s.payments.map((p) => p.method))],
  }));
  const byDay = new Map<string, SaleRowData[]>();
  for (const r of rows) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);
  const groups: SaleDayGroup[] = [...byDay.entries()].map(([key, list]) => {
    const date = parseDateInput(key)!;
    const diff = diffInDays(date, today);
    const prefix = diff === 0 ? "Hoy · " : diff === -1 ? "Ayer · " : "";
    return { key, label: `${prefix}${formatDayName(date)}`, totalLabel: formatARS(list.filter((r) => r.status === "COMPLETED").reduce((n, r) => n + r.totalCents, 0)), count: list.length, rows: list };
  });

  const description = summary.count === 0 ? "Vendé productos y servicios con descuento de stock, varios medios de pago y saldo a cuenta." : `${summary.count === 1 ? "1 venta" : `${summary.count} ventas`} por ${formatARS(summary.totalCents)} en el período.`;

  return (
    <>
      <PageHeader title="Ventas" description={description} actions={actions} />
      {tabs}
      {summary.count > 0 && (
        <dl className="mb-7 grid grid-cols-2 gap-x-8 gap-y-4 border-y border-line py-5 sm:grid-cols-4">
          <Stat label="Vendido" value={formatARS(summary.totalCents)} />
          <Stat label="Comprobantes" value={String(summary.count)} />
          <Stat label="Cobrado" value={formatARS(summary.paidCents)} />
          <Stat label="A cuenta" value={formatARS(summary.balanceCents)} tone={summary.balanceCents > 0 ? "warn" : undefined} />
        </dl>
      )}
      {showSellers && summary.sellers.length > 0 && (
        <details className="group mb-7 rounded-control border border-line px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-ink-2 marker:hidden">
            <span>Ventas por vendedor <span className="font-normal text-ink-3">· para liquidar comisiones</span></span>
            <span className="text-xs text-ink-3 group-open:hidden">Ver</span>
            <span className="hidden text-xs text-ink-3 group-open:inline">Ocultar</span>
          </summary>
          <ul className="mt-3 divide-y divide-line/70">
            {summary.sellers.map((s) => (
              <li key={s.sellerId ?? "none"} className="flex items-center justify-between gap-4 py-2 text-sm">
                <span className="min-w-0 truncate font-medium">{s.name}</span>
                <span className="tnum shrink-0 text-ink-3">{s.count === 1 ? "1 venta" : `${s.count} ventas`}</span>
                <span className="tnum w-32 shrink-0 text-right font-semibold">{formatARS(s.totalCents)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <SalesFilters preset={period.preset} from={toDateInput(period.from)} to={toDateInput(period.to)} today={todayInput} status={status} sellerId={sellerId} staff={staff} />
      {groups.length === 0 ? (
        filtered ? (
          <EmptyState icon={<Receipt />} title="No encontramos ventas con esos filtros" description="Probá con otro período, sacá algún filtro o buscá por otro nombre." className="py-16" />
        ) : (
          <EmptyState
            icon={<Receipt />}
            title="Todavía no hay ventas en este período"
            description="Cuando cobres la primera, la ves acá agrupada por día, con su comprobante para imprimir."
            action={<Link href="/panel/ventas/nueva" className={buttonClass("primary", "md")}><Plus className="size-4" aria-hidden /> Nueva venta</Link>}
            className="py-16"
          />
        )
      ) : (
        <>
          <SalesList groups={groups} />
          {result.truncated && <p className="mt-8 rounded-control bg-sunken px-4 py-3 text-sm text-ink-2">Mostramos los {result.items.length} comprobantes más recientes. Acotá el período para ver el resto.</p>}
        </>
      )}
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "warn" }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{label}</dt>
      <dd className={cn("tnum mt-1 truncate font-display text-[26px] font-semibold leading-none tracking-[-0.02em]", tone === "warn" && "text-warn-ink")}>{value}</dd>
    </div>
  );
}

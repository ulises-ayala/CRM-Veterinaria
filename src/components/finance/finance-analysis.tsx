import Link from "next/link";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/empty-state";
import { bucketLabels } from "@/lib/charts";
import { formatARS } from "@/lib/money";
import { cn } from "@/lib/format";
import { formatDate } from "@/lib/dates";
import type { BreakdownRow, FinanceSummary } from "@/server/services/payments";
import { IncomeChart, type ChartPoint } from "./income-chart";
import { CATEGORY_ICON } from "./payment-meta";
import type { PaymentCategory } from "@/lib/constants";
import { Wallet } from "lucide-react";

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;
const share = (n: number) => `${(n * 100).toLocaleString("es-AR", { maximumFractionDigits: n < 0.1 ? 1 : 0 })}%`;

/** Variación contra el período anterior: dirección + color + texto (nunca solo color). */
function Delta({ value, versus }: { value: number | null; versus: string }) {
  if (value === null) {
    return <p className="mt-2.5 text-[13px] text-ink-3">Sin cobros en el período anterior<br /><span className="tnum">({versus})</span></p>;
  }
  const up = value > 0;
  const flat = value === 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <div className="mt-2.5 text-[13px] text-ink-3">
      <p className={cn("inline-flex items-center gap-1 font-semibold", flat ? "text-ink-2" : up ? "text-ok-ink" : "text-danger-ink")}>
        <Icon className="size-3.5" aria-hidden />
        {flat ? "Sin cambios" : pct(value)}
      </p>
      <p className="tnum mt-0.5">vs. {versus}</p>
    </div>
  );
}

function Tile({ label, hero, children }: { label: string; hero?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("px-0 py-5 sm:px-7 sm:py-6 sm:first:pl-0", hero && "sm:pr-10")}>
      <p className="text-[13px] font-medium text-ink-2">{label}</p>
      {children}
    </div>
  );
}

function BreakdownBars({ rows, icons }: { rows: BreakdownRow[]; icons?: boolean }) {
  if (rows.length === 0) return <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Sin datos en este período.</p>;
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => {
        const Icon = icons ? CATEGORY_ICON[r.key as PaymentCategory] : null;
        return (
          <li key={r.key}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-medium">
                {Icon && <Icon className="size-4 shrink-0 text-ink-3" aria-hidden />}
                <span className="truncate">{r.label}</span>
              </span>
              <span className="tnum shrink-0 text-ink-2">
                <span className="font-semibold text-ink">{formatARS(r.amountCents)}</span>
                <span className="ml-2 inline-block w-10 text-right text-[13px]">{share(r.share)}</span>
              </span>
            </div>
            <div
              role="img"
              aria-label={`${r.label}: ${share(r.share)} del total, ${r.count === 1 ? "1 cobro" : `${r.count} cobros`}`}
              title={`${r.count === 1 ? "1 cobro" : `${r.count} cobros`}`}
              className="h-1.5 overflow-hidden rounded-full bg-sunken"
            >
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(r.share * 100, 1.5)}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function FinanceAnalysis({ s }: { s: FinanceSummary }) {
  const range = `${formatDate(s.range.from)} – ${formatDate(s.range.to)}`;
  const versus = `${formatDate(s.previous.from)} – ${formatDate(s.previous.to)}`;

  if (s.count === 0) {
    return (
      <EmptyState
        icon={<Wallet />}
        title="Todavía no hay cobros en este período"
        description={`No hay cobros entre ${range}. Probá con otro período o registrá el primero desde "Registrar cobro".`}
        className="py-16"
      />
    );
  }

  const points: ChartPoint[] = s.series.map((p) => {
    const l = bucketLabels(p.start, p.end, s.granularity);
    return { key: p.key, axisLabel: l.axis, fullLabel: l.full, amountCents: p.amountCents, count: p.count };
  });
  const gran = s.granularity === "day" ? "Por día" : s.granularity === "week" ? "Por semana" : "Por mes";
  const summary = `Ingresos ${gran.toLowerCase()} del ${range}: ${formatARS(s.totalCents)} en total, ${s.count} cobros.`;

  return (
    <div className="space-y-12">
      {/* KPIs: separados por filetes, no por cajas */}
      <div className="grid divide-y divide-line border-y border-line sm:grid-cols-[1.5fr_1fr_1fr] sm:divide-x sm:divide-y-0">
        <Tile label="Ingresos del período" hero>
          <p className="tnum mt-2 font-display text-[44px] font-bold leading-none tracking-[-0.035em] sm:text-[52px]">{formatARS(s.totalCents)}</p>
          <Delta value={s.changePct} versus={versus} />
        </Tile>
        <Tile label="Cantidad de cobros">
          <p className="tnum mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.03em]">{s.count.toLocaleString("es-AR")}</p>
          <Delta value={s.countChangePct} versus={versus} />
        </Tile>
        <Tile label="Ticket promedio">
          <p className="tnum mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.03em]">{formatARS(s.averageCents)}</p>
          <Delta value={s.averageChangePct} versus={versus} />
        </Tile>
      </div>

      <Section title="Ingresos en el tiempo" description={`${gran} · ${range}`}>
        <IncomeChart points={points} summary={summary} granularityLabel={gran} />
      </Section>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <Section title="Por categoría" description="De dónde viene la plata.">
          <BreakdownBars rows={s.byCategory} icons />
        </Section>
        <Section title="Por medio de pago" description="Cómo te pagan.">
          <BreakdownBars rows={s.byMethod} />
        </Section>
      </div>

      <Section title="Mejores clientes" description="Quiénes más gastaron en el período.">
        {s.topClients.length === 0 ? (
          <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Los cobros de este período no tienen un cliente asociado.</p>
        ) : (
          <ol className="divide-y divide-line">
            {s.topClients.map((c, i) => (
              <li key={c.ownerId}>
                <Link href={`/panel/duenos/${c.ownerId}`} className="group -mx-3 flex items-center gap-4 rounded-control px-3 py-3 transition-colors hover:bg-sunken/70">
                  <span className="tnum w-5 shrink-0 text-center font-display text-[18px] font-bold text-ink-3">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">{c.name}</span>
                    <span className="block text-[13px] text-ink-3">{c.count === 1 ? "1 cobro" : `${c.count} cobros`}</span>
                  </span>
                  <span className="tnum shrink-0 text-[16px] font-semibold">{formatARS(c.amountCents)}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
        {s.anonymousCents > 0 && (
          <p className="tnum mt-3 text-[13px] text-ink-3">
            Además, {formatARS(s.anonymousCents)} en ventas sin cliente asociado (mostrador).
          </p>
        )}
      </Section>
    </div>
  );
}

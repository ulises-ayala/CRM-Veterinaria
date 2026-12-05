import Link from "next/link";
import { Wallet } from "lucide-react";
import { Section } from "@/components/ui/section";
import { EmptyState } from "@/components/ui/empty-state";
import { DeltaChip } from "@/components/charts/delta-chip";
import { Sparkline } from "@/components/charts/sparkline";
import { BarFill, RevealClip } from "@/components/charts/reveal";
import { bucketLabels } from "@/lib/charts";
import { formatARS } from "@/lib/money";
import { cn, initials } from "@/lib/format";
import { formatDate } from "@/lib/dates";
import type { BreakdownRow, FinanceSummary } from "@/server/services/payments";
import { IncomeChart, type ChartPoint } from "./income-chart";
import { CATEGORY_ICON } from "./payment-meta";
import type { PaymentCategory } from "@/lib/constants";

const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("es-AR", { maximumFractionDigits: 1 })}%`;
const share = (n: number) => `${(n * 100).toLocaleString("es-AR", { maximumFractionDigits: n < 0.1 ? 1 : 0 })}%`;
const countLabel = (n: number) => (n === 1 ? "1 cobro" : `${n} cobros`);

/** Escalón de la rampa de marca para la barra apilada (de más oscuro a más claro: orden = ranking). */
const RAMP = ["var(--brand-800)", "var(--brand-600)", "var(--brand)", "var(--brand-300)", "var(--brand-200)", "var(--line-strong)"];

/** Variación contra el período anterior: dirección + color + texto (nunca solo color). */
function Delta({ value, versus, dark }: { value: number | null; versus: string; dark?: boolean }) {
  const muted = dark ? "text-night-fg-2" : "text-ink-3";
  if (value === null) {
    return (
      <p className={cn("mt-3 text-[13px]", muted)}>
        Sin cobros en el período anterior <span className="tnum">({versus})</span>
      </p>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
      <DeltaChip direction={value > 0 ? "up" : value < 0 ? "down" : "flat"} tone={dark ? "onDark" : "money"}>
        {value === 0 ? "Sin cambios" : pct(value)}
      </DeltaChip>
      <span className={cn("tnum text-[12.5px]", muted)}>vs. {versus}</span>
    </div>
  );
}

function Tile({
  label,
  hero,
  spark,
  sparkLabel,
  children,
}: {
  label: string;
  hero?: boolean;
  spark: number[];
  sparkLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between rounded-card p-5 sm:p-6",
        hero ? "night-scope bg-night text-night-fg" : "border border-line bg-surface",
      )}
    >
      <div>
        <p className={cn("text-[13px] font-medium", hero ? "text-night-fg-2" : "text-ink-2")}>{label}</p>
        {children}
      </div>
      <Sparkline values={spark} tone={hero ? "onDark" : "brand"} label={sparkLabel} className="mt-5" />
    </div>
  );
}

function BreakdownRows({ rows }: { rows: BreakdownRow[] }) {
  if (rows.length === 0) return <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Sin datos en este período.</p>;
  const top = rows[0].share || 1;
  return (
    <ul className="space-y-4">
      {rows.map((r, i) => {
        const Icon = CATEGORY_ICON[r.key as PaymentCategory];
        return (
          <li key={r.key} className="flex items-center gap-3.5">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-control bg-sunken text-ink-2">
              {Icon && <Icon className="size-[18px]" />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{r.label}</span>
                <span className="tnum shrink-0">
                  <span className="font-semibold">{formatARS(r.amountCents)}</span>
                  <span className="ml-2 inline-block w-10 text-right text-[13px] text-ink-3">{share(r.share)}</span>
                </span>
              </div>
              <div
                role="img"
                aria-label={`${r.label}: ${share(r.share)} del total, ${countLabel(r.count)}`}
                title={countLabel(r.count)}
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-sunken"
              >
                <BarFill ratio={Math.max(r.share / top, 0.03)} delay={i * 0.05} className="rounded-full bg-brand-600" />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MethodStack({ rows }: { rows: BreakdownRow[] }) {
  if (rows.length === 0) return <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Sin datos en este período.</p>;
  return (
    <div>
      <RevealClip>
        <div role="img" aria-label={`Medios de pago: ${rows.map((r) => `${r.label} ${share(r.share)}`).join(", ")}`} className="flex h-5 gap-[2px] overflow-hidden rounded-full">
          {rows.map((r, i) => (
            <div
              key={r.key}
              title={`${r.label}: ${formatARS(r.amountCents)} (${share(r.share)})`}
              className="grid min-w-[4px] place-items-center text-[11px] font-semibold"
              style={{
                flexGrow: r.amountCents,
                flexBasis: 0,
                background: RAMP[Math.min(i, RAMP.length - 1)],
                color: i < 3 ? "var(--brand-fg)" : "var(--ink-2)",
              }}
            >
              {r.share >= 0.12 && <span className="tnum" style={{ color: i === 0 || i === 1 ? "white" : undefined }}>{share(r.share)}</span>}
            </div>
          ))}
        </div>
      </RevealClip>
      <ul className="mt-5 divide-y divide-line">
        {rows.map((r, i) => (
          <li key={r.key} className="flex items-center gap-3 py-2.5 text-sm">
            <span aria-hidden className="size-3 shrink-0 rounded-[4px]" style={{ background: RAMP[Math.min(i, RAMP.length - 1)] }} />
            <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
            <span className="tnum hidden text-[13px] text-ink-3 sm:inline">{countLabel(r.count)}</span>
            <span className="tnum font-semibold">{formatARS(r.amountCents)}</span>
            <span className="tnum w-10 text-right text-[13px] text-ink-3">{share(r.share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tono pálido y estable por persona (identidad, no dato). */
function personTint(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return { background: `oklch(0.92 0.05 ${h})`, color: `oklch(0.38 0.08 ${h})` };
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
  const unit = s.granularity === "day" ? "día" : s.granularity === "week" ? "semana" : "mes";
  const summary = `Ingresos ${gran.toLowerCase()} del ${range}: ${formatARS(s.totalCents)} en total, ${s.count} cobros.`;

  const sparkIncome = s.series.map((p) => p.amountCents);
  const sparkCount = s.series.map((p) => p.count);
  const sparkAvg = s.series.filter((p) => p.count > 0).map((p) => p.amountCents / p.count);
  const topClient = s.topClients[0]?.amountCents || 1;

  return (
    <div className="space-y-12">
      <div className="grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr]">
        <Tile label="Ingresos del período" hero spark={sparkIncome} sparkLabel={`Evolución de los ingresos ${gran.toLowerCase()}`}>
          <p className="tnum mt-2 font-display text-[44px] font-bold leading-none tracking-[-0.035em] sm:text-[54px]">{formatARS(s.totalCents)}</p>
          <Delta value={s.changePct} versus={versus} dark />
        </Tile>
        <Tile label="Cantidad de cobros" spark={sparkCount} sparkLabel={`Cobros ${gran.toLowerCase()}`}>
          <p className="tnum mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.03em]">{s.count.toLocaleString("es-AR")}</p>
          <Delta value={s.countChangePct} versus={versus} />
        </Tile>
        <Tile label="Ticket promedio" spark={sparkAvg} sparkLabel={`Ticket promedio ${gran.toLowerCase()}`}>
          <p className="tnum mt-2 font-display text-[34px] font-bold leading-none tracking-[-0.03em]">{formatARS(s.averageCents)}</p>
          <Delta value={s.averageChangePct} versus={versus} />
        </Tile>
      </div>

      <Section title="Ingresos en el tiempo" description={`${gran} · ${range}`}>
        <IncomeChart points={points} summary={summary} granularityLabel={gran} unit={unit} />
      </Section>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <Section title="Por categoría" description="De dónde viene la plata.">
          <BreakdownRows rows={s.byCategory} />
        </Section>

        <Section title="Mejores clientes" description="Quiénes más gastaron en el período.">
            {s.topClients.length === 0 ? (
              <p className="rounded-card bg-sunken px-4 py-4 text-sm text-ink-2">Los cobros de este período no tienen un cliente asociado.</p>
            ) : (
              <ol className="-mx-3">
                {s.topClients.map((c, i) => (
                  <li key={c.ownerId}>
                    <Link href={`/panel/duenos/${c.ownerId}`} className="group flex items-center gap-3.5 rounded-control px-3 py-2.5 transition-colors hover:bg-sunken/70">
                      <span className="relative shrink-0">
                        <span aria-hidden className="grid size-10 place-items-center rounded-full text-[13px] font-semibold" style={personTint(c.name)}>
                          {initials(c.name)}
                        </span>
                        <span className="tnum absolute -bottom-1 -left-1 grid size-[18px] place-items-center rounded-full bg-ink text-[10.5px] font-bold text-white ring-2 ring-paper">{i + 1}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-[15px] font-semibold group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">{c.name}</span>
                          <span className="tnum shrink-0 text-[15px] font-semibold">{formatARS(c.amountCents)}</span>
                        </span>
                        <span className="mt-1.5 flex items-center gap-3">
                          <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                            <BarFill ratio={c.amountCents / topClient} delay={i * 0.05} className="rounded-full bg-brand" />
                          </span>
                          <span className="tnum w-16 shrink-0 whitespace-nowrap text-right text-[12.5px] text-ink-3">{countLabel(c.count)}</span>
                        </span>
                      </span>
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

      <Section title="Por medio de pago" description="Cómo te pagan.">
        <MethodStack rows={s.byMethod} />
      </Section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ChartColumn, FileSearch, Info } from "lucide-react";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { indicators } from "@/server/services/stats";
import { reportOptions, runReport } from "@/server/services/reports";
import { runCube } from "@/server/services/cube";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { chipClass } from "@/components/ui/chip-class";
import { FinanceFilters } from "@/components/finance/finance-filters";
import { StatsTabs, isStatsView } from "@/components/stats/stats-tabs";
import { IndicatorsView } from "@/components/stats/indicators-view";
import { ReportTableView } from "@/components/stats/report-table";
import { ReportFilters } from "@/components/stats/report-filters";
import { ExportLink, PrintLink } from "@/components/stats/export-link";
import { CubeBuilder } from "@/components/stats/cube-builder";
import { PivotTable } from "@/components/stats/pivot-table";
import { CUBE, CUBE_FACTS, CUBE_MAX_MONTHS, normalizeCubeConfig } from "@/lib/cube";
import { formatDate, todayDate, toDateInput } from "@/lib/dates";
import { isPeriodPreset, resolvePeriod } from "@/lib/periods";
import { REPORT_KEYS, REPORTS, STATS_DEFAULT_PRESET, applySort, isReportKey, paramsWithout, parseReportParams, type ReportKey } from "@/lib/reports";

export const metadata: Metadata = { title: "Estadísticas" };

type SP = Record<string, string | undefined>;

export default async function StatsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const sp = await searchParams;
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const todayInput = toDateInput(today);
  const canFinance = can(user.role, "finance");
  const view = isStatsView(sp.vista) ? sp.vista : "indicadores";

  const preset = isPeriodPreset(sp.periodo) ? sp.periodo : STATS_DEFAULT_PRESET;
  const period = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
  const periodParams = new URLSearchParams();
  for (const k of ["periodo", "desde", "hasta"]) if (sp[k]) periodParams.set(k, sp[k]!);

  const filters = (
    <FinanceFilters preset={period.preset} from={toDateInput(period.from)} to={toDateInput(period.to)} today={todayInput} full={false} category="" method="" defaultPreset={STATS_DEFAULT_PRESET} />
  );
  const rangeLabel = `${formatDate(period.from)} – ${formatDate(period.to)}`;

  const header = (description: string) => (
    <>
      <PageHeader title="Estadísticas" description={description} />
      <StatsTabs active={view} period={periodParams} />
    </>
  );

  // ───────── Indicadores ─────────
  if (view === "indicadores") {
    const ind = await indicators(db, clinicId, { range: { from: period.from, to: period.to }, timeZone: tz, today, clinicName: clinic.name, includeSales: canFinance });
    return (
      <>
        {header(`Cómo viene la clínica entre el ${rangeLabel}, comparado con el período anterior.`)}
        {filters}
        <IndicatorsView ind={ind} />
      </>
    );
  }

  // ───────── Reportes ─────────
  if (view === "reportes") {
    const available = REPORT_KEYS.filter((k) => canFinance || !REPORTS[k].needsFinance);
    const key: ReportKey = isReportKey(sp.reporte) && available.includes(sp.reporte) ? sp.reporte : "bitacora";
    const def = REPORTS[key];
    const params = parseReportParams(key, sp, today);
    const [raw, options] = await Promise.all([
      runReport(db, clinicId, { timeZone: tz, today, clinicName: clinic.name }, params),
      key === "bitacora" ? reportOptions(db, clinicId) : Promise.resolve({ eventTypes: [], professionals: [] }),
    ]);
    const { table, key: sortKey, dir: sortDir } = applySort(raw, params.orden, params.dir);

    const reportHref = (k: ReportKey) => {
      const p = new URLSearchParams(periodParams);
      p.set("vista", "reportes");
      p.set("reporte", k);
      return `/panel/estadisticas?${p}`;
    };
    const sortHref = (col: string, dir: "asc" | "desc") => {
      const p = paramsWithout(sp, "orden", "dir");
      p.set("vista", "reportes");
      p.set("reporte", key);
      p.set("orden", col);
      p.set("dir", dir);
      return `/panel/estadisticas?${p}`;
    };
    const carry = paramsWithout(sp, "vista", "orden", "dir", "reporte");
    carry.set("reporte", key);
    const exportHref = `/panel/estadisticas/exportar?${carry}`;
    const printCarry = paramsWithout(sp, "vista", "reporte");
    const printHref = `/imprimir/reportes/${key}${printCarry.size ? `?${printCarry}` : ""}`;

    return (
      <>
        {header("Listados listos para trabajar: filtrá, ordená, exportá a Excel o imprimí.")}
        <nav aria-label="Reporte" className="-mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {available.map((k) => (
            <Link key={k} href={reportHref(k)} replace aria-current={k === key ? "page" : undefined} className={chipClass(k === key, "h-10 shrink-0 sm:h-9")}>
              {REPORTS[k].label}
            </Link>
          ))}
        </nav>
        {def.usesPeriod && filters}
        <ReportFilters report={key} params={params} eventTypes={options.eventTypes} professionals={options.professionals} />

        <section aria-labelledby="reporte-titulo" className="glass min-w-0 rounded-card">
          <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line px-5 py-5 sm:px-6">
            <div className="min-w-0 max-w-2xl">
              <h2 id="reporte-titulo" className="text-[22px] leading-tight">{def.label}</h2>
              <p className="mt-1 text-[14px] text-ink-2">{def.description}</p>
              <p className="tnum mt-2 text-[13px] font-medium text-ink-3" aria-live="polite">{table.summary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {key === "vencidos" && table.rows.length > 0 && (
                <Link href="/panel/recordatorios" className="inline-flex min-h-10 items-center px-1 text-[13px] font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink sm:min-h-0">
                  Avisar a todos desde Recordatorios
                </Link>
              )}
              <ExportLink href={exportHref} disabled={table.rows.length === 0} />
              <PrintLink href={printHref} />
            </div>
          </header>

          {table.rows.length === 0 ? (
            <EmptyState
              icon={<FileSearch strokeWidth={1.75} />}
              title={key === "vencidos" ? "No hay nada vencido" : key === "deuda" ? "Nadie te debe nada" : "No hay resultados"}
              description={key === "vencidos" ? "Todas las vacunas y controles están al día." : key === "deuda" ? "Cuando una venta quede a cuenta, el cliente aparece acá." : "Probá con otro período o sacá algún filtro."}
              className="py-14"
            />
          ) : (
            <>
              <ReportTableView table={table} sortKey={sortKey} sortDir={sortDir} sortHref={sortHref} />
              {(table.truncated || table.note) && (
                <div className="space-y-3 border-t border-line px-5 py-4 sm:px-6">
                  {table.truncated && (
                    <p className="flex items-start gap-2 rounded-control bg-sunken px-4 py-3 text-sm text-ink-2">
                      <Info className="mt-0.5 size-4 shrink-0" aria-hidden strokeWidth={1.75} />
                      Mostramos las primeras {table.rows.length.toLocaleString("es-AR")} de {table.totalRows.toLocaleString("es-AR")}. Acotá el período o sumá filtros para ver el resto.
                    </p>
                  )}
                  {table.note && <p className="max-w-3xl text-[13px] text-ink-3">{table.note}</p>}
                </div>
              )}
            </>
          )}
        </section>
      </>
    );
  }

  // ───────── Análisis (cubo) ─────────
  const config = normalizeCubeConfig(sp);
  const facts = CUBE_FACTS.filter((f) => canFinance || !CUBE[f].needsFinance);
  const cfg = facts.includes(config.fact) ? config : normalizeCubeConfig({ hecho: facts[0] });
  const out = await runCube(db, clinicId, tz, cfg, { from: period.from, to: period.to });
  const def = CUBE[cfg.fact];
  const carry = new URLSearchParams();
  for (const k of ["periodo", "desde", "hasta"]) if (sp[k]) carry.set(k, sp[k]!);
  carry.set("reporte", "cubo");
  carry.set("hecho", cfg.fact);
  carry.set("fila", cfg.rowDim);
  carry.set("col", cfg.colDim ?? "ninguna");
  carry.set("medida", cfg.measure);

  return (
    <>
      {header("Armá tu propia tabla: elegí qué mirar, cómo abrirlo y qué medir. La URL guarda tu armado para compartirlo.")}
      {filters}
      <CubeBuilder config={cfg} facts={facts} />
      <section aria-label="Resultado del análisis" className="glass min-w-0 rounded-card">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line px-5 py-4 sm:px-6">
          <p className="tnum text-[14px] font-medium text-ink-2" aria-live="polite">
            {out.result.empty ? "No hay datos en este período." : `${out.result.rows.length} ${out.result.rows.length === 1 ? "fila" : "filas"} · ${formatDate(out.range.from)} – ${formatDate(out.range.to)}`}
          </p>
          <ExportLink href={`/panel/estadisticas/exportar?${carry}`} label="Exportar CSV" disabled={out.result.empty} />
        </header>
        {out.clamped && (
          <p className="mx-5 mt-4 flex items-start gap-2 rounded-control bg-sunken px-4 py-3 text-sm text-ink-2 sm:mx-6">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden strokeWidth={1.75} />
            El análisis abarca hasta {CUBE_MAX_MONTHS} meses: recortamos el período para empezar el {formatDate(out.range.from)}.
          </p>
        )}
        {out.result.empty ? (
          <EmptyState icon={<ChartColumn strokeWidth={1.75} />} title="No hay datos para armar la tabla" description={`No encontramos ${def.rowNoun} entre el ${formatDate(out.range.from)} y el ${formatDate(out.range.to)}. Probá con otro período.`} className="py-14" />
        ) : (
          <>
            <PivotTable result={out.result} config={cfg} />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line px-5 py-4 text-[13px] text-ink-3 sm:px-6">
              <span className="flex items-center gap-2">
                Menos
                <span aria-hidden className="h-2 w-24 rounded-full" style={{ background: "linear-gradient(90deg, color-mix(in oklch, var(--brand) 8%, var(--surface-solid)), color-mix(in oklch, var(--brand) 54%, var(--surface-solid)))" }} />
                más
              </span>
              {(out.result.foldedRows > 0 || out.result.foldedCols > 0) && (
                <span>
                  &ldquo;Otros&rdquo; junta {[out.result.foldedRows > 0 && `${out.result.foldedRows} filas`, out.result.foldedCols > 0 && `${out.result.foldedCols} columnas`].filter(Boolean).join(" y ")} menores. Los meses van en orden cronológico.
                </span>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}

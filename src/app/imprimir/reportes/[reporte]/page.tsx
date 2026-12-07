import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireStaff } from "@/server/auth/staff";
import { can } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { reportOptions, runReport } from "@/server/services/reports";
import { PrintPage } from "@/components/print/print-sheet";
import { PrintToolbar } from "@/components/print/print-toolbar";
import { ReportSheet } from "@/components/print/report-sheet";
import { EVENT_CATEGORY_LABEL, type EventCategory } from "@/lib/constants";
import { formatDate, todayDate } from "@/lib/dates";
import { RUBRO_GROUPING_LABEL, REPORTS, applySort, isReportKey, paramsWithout, parseReportParams } from "@/lib/reports";

export const metadata: Metadata = { title: "Reporte" };

type SP = Record<string, string | undefined>;

/** Versión imprimible de un reporte. Mismos parámetros y mismo servicio que la pantalla y el CSV. */
export default async function PrintReportPage({ params, searchParams }: { params: Promise<{ reporte: string }>; searchParams: Promise<SP> }) {
  const { clinicId, clinic, user } = await requireStaff();
  const { reporte } = await params;
  const sp = await searchParams;
  if (!isReportKey(reporte) || !can(user.role, "reports")) notFound();
  const def = REPORTS[reporte];
  if (def.needsFinance && !can(user.role, "finance")) notFound();

  const tz = clinic.timezone;
  const today = todayDate(tz);
  const p = parseReportParams(reporte, sp, today);
  const raw = await runReport(db, clinicId, { timeZone: tz, today, clinicName: clinic.name }, p);
  const { table } = applySort(raw, p.orden, p.dir);

  const filters: string[] = [];
  if (def.usesPeriod) filters.push(`Período: ${formatDate(p.range.from)} – ${formatDate(p.range.to)}`);
  if (reporte === "sin-actividad") filters.push(`Sin actividad hace más de ${p.meses} meses`);
  if (reporte === "rubros") filters.push(RUBRO_GROUPING_LABEL[p.agrupar]);
  if (p.categoria) filters.push(`Categoría: ${EVENT_CATEGORY_LABEL[p.categoria as EventCategory] ?? "Otros"}`);
  if (reporte === "bitacora" && (p.tipo || p.profesional)) {
    const o = await reportOptions(db, clinicId);
    const t = o.eventTypes.find((x) => x.id === p.tipo);
    const pr = o.professionals.find((x) => x.id === p.profesional);
    if (t) filters.push(`Tipo: ${t.name}`);
    if (pr) filters.push(`Profesional: ${pr.name}`);
  }
  const back = new URLSearchParams(paramsWithout(sp));
  back.set("vista", "reportes");
  back.set("reporte", reporte);

  return (
    <PrintPage color={clinic.primaryColor} toolbar={<PrintToolbar backHref={`/panel/estadisticas?${back}`} backLabel="Estadísticas" title={def.label} />}>
      <ReportSheet clinic={clinic} title={def.label} issued={formatDate(today)} filters={filters} table={table} />
    </PrintPage>
  );
}

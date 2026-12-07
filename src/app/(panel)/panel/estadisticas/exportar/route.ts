import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { getRouteStaff } from "@/server/auth/route-auth";
import { can } from "@/server/auth/permissions";
import { CUBE, normalizeCubeConfig, pivotCsv } from "@/lib/cube";
import { csvFilename } from "@/lib/csv";
import { toDateInput, todayDate } from "@/lib/dates";
import { isPeriodPreset, resolvePeriod } from "@/lib/periods";
import { STATS_DEFAULT_PRESET, isReportKey, parseReportParams, REPORTS, reportCsv, applySort } from "@/lib/reports";
import { runCube } from "@/server/services/cube";
import { runReport } from "@/server/services/reports";

export const dynamic = "force-dynamic";

const text = (body: string, status: number) => new NextResponse(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

/**
 * Exporta a CSV (UTF-8 con BOM, separador ";") lo mismo que muestra la pantalla: vuelve a correr el servicio con los
 * mismos filtros validados. La clínica sale de la sesión.
 *   GET /panel/estadisticas/exportar?reporte=bitacora&periodo=…        (un reporte)
 *   GET /panel/estadisticas/exportar?reporte=cubo&hecho=…&fila=…&col=…&medida=…
 */
export async function GET(req: Request) {
  const staff = await getRouteStaff();
  if (!staff) return text("Tu sesión venció. Ingresá de nuevo.", 401);
  if (!can(staff.user.role, "reports")) return text("No tenés permiso para exportar estadísticas.", 403);
  const canFinance = can(staff.user.role, "finance");

  const clinic = await db.clinic.findUnique({ where: { id: staff.clinicId }, select: { name: true, timezone: true } });
  if (!clinic) return text("No encontramos la clínica.", 404);
  const tz = clinic.timezone;
  const today = todayDate(tz);
  const sp = Object.fromEntries(new URL(req.url).searchParams.entries()) as Record<string, string | undefined>;
  const fileDay = toDateInput(today);
  const headers = (filename: string) => ({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  });

  if (sp.reporte === "cubo") {
    const config = normalizeCubeConfig(sp);
    if (CUBE[config.fact].needsFinance && !canFinance) return text("No tenés permiso para exportar este análisis.", 403);
    const preset = isPeriodPreset(sp.periodo) ? sp.periodo : STATS_DEFAULT_PRESET;
    const range = resolvePeriod(preset, today, { from: sp.desde, to: sp.hasta });
    const out = await runCube(db, staff.clinicId, tz, config, { from: range.from, to: range.to });
    const def = CUBE[config.fact];
    const rowLabel = def.dimensions.find((d) => d.key === config.rowDim)!.label;
    const kind = def.measures.find((m) => m.key === config.measure)!.kind;
    return new NextResponse(pivotCsv(out.result, rowLabel, kind), { headers: headers(csvFilename(`analisis-${def.label}`, fileDay)) });
  }

  if (!isReportKey(sp.reporte)) return text("Reporte desconocido.", 400);
  const def = REPORTS[sp.reporte];
  if (def.needsFinance && !canFinance) return text("No tenés permiso para exportar este reporte.", 403);
  const params = parseReportParams(def.key, sp, today);
  const table = await runReport(db, staff.clinicId, { timeZone: tz, today, clinicName: clinic.name }, params);
  const sorted = applySort(table, params.orden, params.dir).table;
  return new NextResponse(reportCsv(sorted), { headers: headers(csvFilename(def.label, fileDay)) });
}


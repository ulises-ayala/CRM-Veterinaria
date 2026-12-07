import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { cronAuthorized } from "@/server/auth/cron";
import { getEmailChannel } from "@/server/notifications";
import { runNotifications } from "@/server/services/notify";

export const dynamic = "force-dynamic";

/** Job de avisos: recordatorios en ventana + turnos dentro de la anticipación de cada clínica (con links de confirmar/cancelar). Conviene correrlo cada hora. Protegido con Bearer CRON_SECRET. */
export async function GET(req: NextRequest) {
  if (!cronAuthorized(req)) return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  try {
    const summary = await runNotifications(db, getEmailChannel(), { baseUrl: process.env.APP_URL ?? new URL(req.url).origin });
    return NextResponse.json({ ok: true, ...summary });
  } catch (e) {
    console.error("[cron/notify]", e);
    return NextResponse.json({ ok: false, error: "Falló el job de avisos" }, { status: 500 });
  }
}

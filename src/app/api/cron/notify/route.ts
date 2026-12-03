import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { getEmailChannel } from "@/server/notifications";
import { runNotifications } from "@/server/services/notify";

export const dynamic = "force-dynamic";

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Job diario de avisos: recordatorios en ventana + turnos de mañana. Protegido con Bearer CRON_SECRET. */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  try {
    const summary = await runNotifications(db, getEmailChannel());
    return NextResponse.json({ ok: true, ...summary });
  } catch (e) {
    console.error("[cron/notify]", e);
    return NextResponse.json({ ok: false, error: "Falló el job de avisos" }, { status: 500 });
  }
}

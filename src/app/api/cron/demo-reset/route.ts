import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { cronAuthorized } from "@/server/auth/cron";
import { seedDemo } from "../../../../../prisma/seed";

export const dynamic = "force-dynamic";
// El seed hace unas miles de inserciones: con la base en la misma región tarda ~15–30 s.
export const maxDuration = 300;

/**
 * Reinicia la clínica demo ("san-roque") con datos frescos relativos a hoy. Solo con DEMO_MODE=true
 * (nunca toca otras clínicas). Lo llama Vercel Cron cada noche (vercel.json); también sirve para cargar
 * la demo por primera vez ("Run" en Vercel → Settings → Cron Jobs). Protegido con Bearer CRON_SECRET.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  if (process.env.DEMO_MODE !== "true") return NextResponse.json({ ok: false, error: "DEMO_MODE no está activo" }, { status: 403 });
  try {
    const started = Date.now();
    const summary = await seedDemo(db);
    return NextResponse.json({ ok: true, ms: Date.now() - started, summary });
  } catch (e) {
    console.error("[cron/demo-reset]", e);
    return NextResponse.json({ ok: false, error: "Falló el reinicio de la demo" }, { status: 500 });
  }
}

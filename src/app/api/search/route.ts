import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { searchGlobal } from "@/server/services/search";

export const dynamic = "force-dynamic";

/** Buscador global del panel. El clinicId sale SIEMPRE de la sesión. */
export async function GET(req: NextRequest) {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") return NextResponse.json({ hits: [] }, { status: 401 });
  const user = await db.staffUser.findFirst({ where: { id: session.sub, clinicId: session.clinicId }, select: { clinicId: true } });
  if (!user) return NextResponse.json({ hits: [] }, { status: 401 });
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  const petsOnly = req.nextUrl.searchParams.get("scope") === "pets";
  const hits = await searchGlobal(db, user.clinicId, q, petsOnly ? 8 : 6, { petsOnly });
  return NextResponse.json({ hits });
}

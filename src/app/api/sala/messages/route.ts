import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { listTicketMessages } from "@/server/services/waiting";

export const dynamic = "force-dynamic";

/** Conversación de un turno de la sala. Solo de la clínica de la sesión. */
export async function GET(req: NextRequest) {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") return NextResponse.json({ messages: [] }, { status: 401 });
  const user = await db.staffUser.findFirst({ where: { id: session.sub, clinicId: session.clinicId }, select: { id: true, clinicId: true } });
  if (!user) return NextResponse.json({ messages: [] }, { status: 401 });
  const ticketId = req.nextUrl.searchParams.get("ticket") ?? "";
  if (!ticketId) return NextResponse.json({ messages: [] }, { status: 400 });
  const rows = await listTicketMessages(db, user.clinicId, ticketId);
  return NextResponse.json({
    me: user.id,
    messages: rows.map((m) => ({ id: m.id, authorId: m.authorId, author: m.author.name, role: m.author.role, body: m.body, at: m.createdAt.toISOString() })),
  });
}

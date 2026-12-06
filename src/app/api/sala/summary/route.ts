import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "@/server/auth/session";
import { unreadMessages, waitingCount } from "@/server/services/waiting";

export const dynamic = "force-dynamic";

/**
 * Resumen liviano para el menú y los avisos: cuántos esperan y qué mensajes sin leer tiene el usuario.
 * El clinicId y el usuario salen SIEMPRE de la sesión.
 */
export async function GET() {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") return NextResponse.json({ waiting: 0, unread: [] }, { status: 401 });
  const user = await db.staffUser.findFirst({ where: { id: session.sub, clinicId: session.clinicId }, select: { id: true, clinicId: true } });
  if (!user) return NextResponse.json({ waiting: 0, unread: [] }, { status: 401 });
  const [waiting, unread] = await Promise.all([waitingCount(db, user.clinicId), unreadMessages(db, user.clinicId, user.id)]);
  return NextResponse.json({
    waiting,
    unread: unread.map((u) => ({ ticketId: u.ticketId, count: u.count, petName: u.petName, author: u.last.author, body: u.last.body, at: u.last.at.toISOString(), mine: u.mine })),
  });
}

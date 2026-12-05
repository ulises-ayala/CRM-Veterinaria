import { db } from "@/server/db";
import { OWNER_COOKIE, STAFF_COOKIE, readSession } from "./session";

/** Staff autenticado para Route Handlers: devuelve null (no redirige) si no hay sesión válida. */
export async function getRouteStaff() {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") return null;
  const user = await db.staffUser.findFirst({
    where: { id: session.sub, clinicId: session.clinicId },
    select: { id: true, name: true, role: true, clinicId: true },
  });
  return user ? { user, clinicId: user.clinicId } : null;
}

/** Dueño autenticado para Route Handlers (null si no hay sesión). */
export async function getRouteOwner() {
  const session = await readSession(OWNER_COOKIE);
  if (!session || session.typ !== "owner") return null;
  const owner = await db.owner.findFirst({ where: { id: session.sub, clinicId: session.clinicId }, select: { id: true, clinicId: true } });
  return owner ?? null;
}

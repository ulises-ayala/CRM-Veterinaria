import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "./session";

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

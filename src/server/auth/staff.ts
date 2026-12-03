import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { STAFF_COOKIE, readSession } from "./session";
import { can, type Permission } from "./permissions";

/**
 * Devuelve el staff autenticado y SU clinicId (de la sesión, nunca del cliente).
 * Redirige a /login si no hay sesión válida.
 */
export const requireStaff = cache(async () => {
  const session = await readSession(STAFF_COOKIE);
  if (!session || session.typ !== "staff") redirect("/login");
  const user = await db.staffUser.findFirst({
    where: { id: session.sub, clinicId: session.clinicId },
    include: { clinic: true },
  });
  if (!user) redirect("/login");
  const { clinic, ...rest } = user;
  return { user: rest, clinic, clinicId: clinic.id };
});

export type StaffContext = Awaited<ReturnType<typeof requireStaff>>;

/** Para Server Actions: lanza si el rol no alcanza (chequeo siempre en servidor). */
export async function requirePermission(permission: Permission) {
  const ctx = await requireStaff();
  if (!can(ctx.user.role, permission)) throw new ForbiddenError();
  return ctx;
}

export class ForbiddenError extends Error {
  constructor() {
    super("No tenés permiso para realizar esta acción.");
  }
}

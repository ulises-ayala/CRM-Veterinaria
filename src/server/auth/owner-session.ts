import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/server/db";
import { OWNER_COOKIE, clearSessionCookie, readSession, setSessionCookie } from "./session";

/** Clínica por slug (cacheada por request). null si no existe. */
export const getClinicBySlug = cache(async (slug: string) => db.clinic.findUnique({ where: { slug } }));

/**
 * Dueño autenticado en ESTA clínica, o null. Verifica sesión de dueño (cookie propia, nunca la de staff),
 * que la sesión sea de la clínica del slug y que el dueño siga existiendo en ella.
 */
export const getOwnerContext = cache(async (slug: string) => {
  const clinic = await getClinicBySlug(slug);
  if (!clinic) return null;
  const session = await readSession(OWNER_COOKIE);
  if (!session || session.typ !== "owner" || session.clinicId !== clinic.id) return null;
  const owner = await db.owner.findFirst({ where: { id: session.sub, clinicId: clinic.id } });
  if (!owner) return null;
  return { owner, clinic };
});

/** Para páginas del portal: redirige al ingreso si no hay sesión. */
export async function requireOwner(slug: string) {
  const ctx = await getOwnerContext(slug);
  if (!ctx) redirect(`/c/${slug}/portal`);
  return ctx;
}

export async function startOwnerSession(ownerId: string, clinicId: string) {
  await setSessionCookie(OWNER_COOKIE, { typ: "owner", sub: ownerId, clinicId });
}

export async function endOwnerSession() {
  await clearSessionCookie(OWNER_COOKIE);
}

"use server";

import { db } from "@/server/db";
import { getClinicBySlug } from "@/server/auth/owner-session";
import { respondWithToken, type RespondResult } from "@/server/services/appointment-tokens";

/**
 * Confirmar / cancelar un turno desde el link del email. Pública (sin sesión): la autoridad es el token,
 * que es de un solo propósito, de un solo uso y de ESTA clínica (el slug de la URL tiene que coincidir).
 * La respuesta no devuelve nada más que mascota, clínica y horario.
 */
export async function respondToAppointmentAction(slug: string, _prev: RespondResult | null, fd: FormData): Promise<RespondResult> {
  const clinic = await getClinicBySlug(slug);
  if (!clinic) return { ok: false, reason: "invalid" };
  const raw = String(fd.get("token") ?? "");
  return respondWithToken(db, clinic.id, raw);
}

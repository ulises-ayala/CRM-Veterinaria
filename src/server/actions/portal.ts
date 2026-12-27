"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/server/db";
import { getClinicBySlug, endOwnerSession, startOwnerSession } from "@/server/auth/owner-session";
import { consumeLoginToken, requestLoginToken } from "@/server/services/portal-tokens";
import { getEmailChannel } from "@/server/notifications";
import { emailOrigin, requestOrigin } from "@/server/request-url";
import { isDemoClinic } from "@/server/demo";

export interface MagicLinkState {
  status?: "idle" | "sent" | "error";
  message?: string;
  email?: string;
  /** Solo en la clínica demo: el link se muestra en pantalla en vez de depender de un correo real. */
  demoLink?: string;
}

const emailSchema = z.string().trim().toLowerCase().email("Ingresá un email válido");

export async function requestMagicLinkAction(slug: string, _prev: MagicLinkState, fd: FormData): Promise<MagicLinkState> {
  const clinic = await getClinicBySlug(slug);
  if (!clinic) return { status: "error", message: "No encontramos esta veterinaria." };
  const parsed = emailSchema.safeParse(fd.get("email"));
  const raw = String(fd.get("email") ?? "");
  if (!parsed.success) return { status: "error", message: "Revisá el email: parece que le falta algo.", email: raw };

  const demo = isDemoClinic(slug);
  // En demo no se limita (la demo se prueba muchas veces seguidas); en producción, tope por hora.
  const issued = await requestLoginToken(db, clinic.id, parsed.data, new Date(), demo ? { maxPerHour: 10_000 } : {});
  let demoLink: string | undefined;
  if (issued) {
    const link = `${await (demo ? requestOrigin() : emailOrigin())}/c/${slug}/portal/acceso?token=${issued.token}`;
    const { email, firstName } = issued.owner;
    // Después de responder: si se esperara al proveedor, la demora delataría qué emails están registrados.
    after(() => getEmailChannel(clinic).send(email, {
      subject: `Tu acceso al portal de ${clinic.name}`,
      body: `Hola ${firstName}! Entrá a tus mascotas con este enlace (vale 30 minutos y se usa una sola vez): ${link}`,
      buttons: [{ url: link, label: "Entrar al portal" }],
    }));
    if (demo) demoLink = link;
  }
  // Mensaje neutro: sea cual sea el resultado, no revela qué emails están registrados.
  return {
    status: "sent",
    email: parsed.data,
    message: "Si ese email está registrado en la veterinaria, te mandamos un enlace para entrar. Vale 30 minutos.",
    demoLink,
  };
}

/** Canje del token (POST desde la página de acceso: así un prefetch del correo no lo gasta). */
export async function confirmMagicLinkAction(slug: string, fd: FormData) {
  const clinic = await getClinicBySlug(slug);
  if (!clinic) redirect("/");
  const token = String(fd.get("token") ?? "");
  const res = await consumeLoginToken(db, clinic.id, token);
  if (!res) redirect(`/c/${slug}/portal/acceso?error=1`);
  await startOwnerSession(res.ownerId, res.clinicId);
  redirect(`/c/${slug}/portal`);
}

export async function ownerLogoutAction(slug: string) {
  await endOwnerSession();
  redirect(`/c/${slug}/portal`);
}

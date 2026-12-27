import { isDemoClinic } from "@/server/demo";
import { ConsoleEmailChannel } from "./console-email";
import { fromAddress, ResendEmailChannel } from "./resend-email";
import type { EmailSender, NotificationChannel } from "./types";

export type { EmailSender, NotificationChannel, OutgoingMessage } from "./types";

const DISABLED: NotificationChannel = {
  name: "EMAIL",
  disabled: true,
  async send() {
    console.error("[email] Falta configurar RESEND_API_KEY y EMAIL_FROM: no se envió nada.");
    return { ok: false, error: "email sin configurar" };
  },
};

/**
 * Canal de email de una clínica:
 *  - Con RESEND_API_KEY + EMAIL_FROM: envío real.
 *  - Clínica demo: simulado siempre. Su panel es público, así que cualquiera podría escribirle a un desconocido desde
 *    nuestro dominio; solo salen de verdad los emails a las direcciones de DEMO_EMAIL_ALLOWLIST.
 *  - Sin configurar: simulado en desarrollo, deshabilitado en producción.
 */
export function getEmailChannel(sender: EmailSender): NotificationChannel {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = fromAddress(process.env.EMAIL_FROM);
  const real = apiKey && from ? new ResendEmailChannel({ apiKey, from, sender }) : null;
  const simulated = new ConsoleEmailChannel();

  if (isDemoClinic(sender.slug)) {
    const allowed = new Set((process.env.DEMO_EMAIL_ALLOWLIST ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean));
    return { name: "EMAIL", send: (to, message) => (real && allowed.has(to.trim().toLowerCase()) ? real : simulated).send(to, message) };
  }
  return real ?? (process.env.NODE_ENV === "production" ? DISABLED : simulated);
}

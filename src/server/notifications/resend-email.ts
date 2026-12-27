import { randomUUID } from "node:crypto";
import { renderEmailHtml } from "./email-html";
import type { EmailSender, NotificationChannel, OutgoingMessage } from "./types";

const ENDPOINT = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;
const ATTEMPTS = 3;
const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+$/;

/** Dirección de EMAIL_FROM: acepta "avisos@dominio" o "Huella <avisos@dominio>" (el nombre lo pone cada clínica). */
export function fromAddress(value: string | undefined): string | null {
  const address = (value?.match(/<([^>]+)>/)?.[1] ?? value ?? "").trim();
  return EMAIL.test(address) ? address : null;
}

/** Nombre visible del remitente: sin caracteres que rompan el encabezado. */
const displayName = (name: string) => name.replace(/[\r\n"<>\\,;:@]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/**
 * Emails reales con Resend. Salen de la dirección de Huella con el nombre de la clínica, y las respuestas van al
 * email de la clínica. Reintenta los fallos pasajeros con la misma clave de idempotencia: nunca manda dos veces.
 */
export class ResendEmailChannel implements NotificationChannel {
  readonly name = "EMAIL" as const;

  constructor(private readonly config: { apiKey: string; from: string; sender: EmailSender; retryDelayMs?: number }) {}

  async send(to: string, message: OutgoingMessage): Promise<{ ok: boolean; error?: string }> {
    const { apiKey, from, sender } = this.config;
    const replyTo = sender.email?.trim();
    const payload = JSON.stringify({
      from: `"${displayName(sender.name)}" <${from}>`,
      to: [to],
      subject: (message.subject ?? sender.name).replace(/[\r\n]+/g, " "),
      text: message.body,
      html: renderEmailHtml(sender, message),
      ...(replyTo && EMAIL.test(replyTo) ? { reply_to: replyTo } : {}),
    });
    const headers = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "huella", "Idempotency-Key": randomUUID() };

    let error = "error de red";
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      if (attempt > 1) await new Promise((r) => setTimeout(r, (this.config.retryDelayMs ?? 1000) * (attempt - 1)));
      try {
        const res = await fetch(ENDPOINT, { method: "POST", headers, body: payload, signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (res.ok) return { ok: true };
        const detail = (await res.json().catch(() => null)) as { name?: string; message?: string } | null;
        error = `${res.status} ${detail?.name ?? ""}`.trim();
        // Pasajeros: demasiados por segundo o caída del proveedor. Cupo agotado, clave o dominio inválidos no se arreglan reintentando.
        if (res.status < 500 && detail?.name !== "rate_limit_exceeded") break;
      } catch (e) {
        error = e instanceof Error ? e.name : "error de red";
      }
    }
    // Sin destinatario ni contenido: los registros no guardan datos de los dueños.
    console.error(`[email] Resend no envió el mensaje de ${sender.slug}: ${error}`);
    return { ok: false, error };
  }
}

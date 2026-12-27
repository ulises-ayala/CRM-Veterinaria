import type { EmailSender, OutgoingMessage } from "./types";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c]);

const URL_AT_END = /^([\s\S]*?):?\s*(https?:\/\/\S+)$/;
const P = "margin:0 0 16px;font-size:16px;line-height:1.55;color:#22262b";

/**
 * Versión HTML de un aviso: tabla simple con estilos en línea, que es lo que entienden todos los clientes de correo.
 * Cada párrafo que termina en un enlace se parte en texto + botón (o enlace, si no está en `buttons`).
 */
export function renderEmailHtml(sender: EmailSender, message: OutgoingMessage): string {
  const labels = new Map(message.buttons?.map((b) => [b.url, b.label]));
  const blocks = message.body.split(/\n{2,}/).map((paragraph) => {
    const match = URL_AT_END.exec(paragraph.trim());
    if (!match) return `<p style="${P}">${escapeHtml(paragraph.trim()).replace(/\n/g, "<br>")}</p>`;
    const [, text, url] = match;
    const href = escapeHtml(url);
    const label = labels.get(url);
    if (!label) return `<p style="${P}"><a href="${href}" style="color:#22262b;text-decoration:underline">${escapeHtml(text || url)}</a></p>`;
    return (
      (text ? `<p style="${P}">${escapeHtml(text)}.</p>` : "") +
      `<p style="margin:0 0 24px"><a href="${href}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:#15181c;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${escapeHtml(label)}</a></p>`
    );
  });
  const contact = [sender.address, sender.phone].filter(Boolean).map((v) => escapeHtml(v!)).join(" · ");
  const name = escapeHtml(sender.name);
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(message.subject ?? sender.name)}</title></head>
<body style="margin:0;padding:0;background:#eef1f4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f4"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
<tr><td style="padding:28px 28px 0;font-size:18px;font-weight:700;color:#15181c">${name}</td></tr>
<tr><td style="padding:20px 28px 12px">${blocks.join("\n")}</td></tr>
<tr><td style="padding:16px 28px 28px;border-top:1px solid #e6e9ed;font-size:13px;line-height:1.5;color:#5c646d">${contact ? `${contact}<br>` : ""}Te escribimos porque tu mascota se atiende en ${name}.</td></tr>
</table></td></tr></table></body></html>`;
}

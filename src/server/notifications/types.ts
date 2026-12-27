export interface OutgoingMessage {
  subject?: string;
  /** Texto plano: es lo que queda guardado en el historial de avisos. */
  body: string;
  /** Enlaces del texto que en el email se muestran como botón (el resto queda como enlace común). */
  buttons?: Array<{ url: string; label: string }>;
}

/** Canal de aviso (email por Resend, simulado en la demo y en local). */
export interface NotificationChannel {
  readonly name: "EMAIL" | "WHATSAPP" | "IN_APP";
  /** Sin proveedor configurado: no se puede enviar nada. Los avisos quedan pendientes en vez de darse por enviados. */
  readonly disabled?: boolean;
  send(to: string, message: OutgoingMessage): Promise<{ ok: boolean; error?: string }>;
}

/** Datos de la clínica con los que se firma el email. */
export interface EmailSender {
  slug: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

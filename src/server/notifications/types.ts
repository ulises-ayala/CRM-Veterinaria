/** Canal de aviso. En demo: consola. Listo para enchufar Resend / SMTP. */
export interface NotificationChannel {
  readonly name: "EMAIL" | "WHATSAPP" | "IN_APP";
  send(to: string, message: { subject?: string; body: string }): Promise<{ ok: boolean; error?: string }>;
}

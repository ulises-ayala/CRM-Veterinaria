import type { NotificationChannel } from "./types";

export class ConsoleEmailChannel implements NotificationChannel {
  readonly name = "EMAIL" as const;
  async send(to: string, message: { subject?: string; body: string }) {
    console.log(`[email:demo] → ${to}\n  asunto: ${message.subject ?? "(sin asunto)"}\n  ${message.body}`);
    return { ok: true };
  }
}

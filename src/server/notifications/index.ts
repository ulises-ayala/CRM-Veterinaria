import { ConsoleEmailChannel } from "./console-email";
import type { NotificationChannel } from "./types";

export type { NotificationChannel } from "./types";

/** Punto único para cambiar de proveedor (Resend/SMTP) sin tocar el resto. */
export function getEmailChannel(): NotificationChannel {
  return new ConsoleEmailChannel();
}

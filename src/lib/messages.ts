import { formatDate } from "./dates";

export function reminderMessage(p: {
  ownerFirstName?: string | null;
  clinicName: string;
  petName: string;
  title: string;
  dueDate: Date;
  overdue: boolean;
}) {
  const hello = p.ownerFirstName ? `Hola ${p.ownerFirstName}!` : "Hola!";
  const when = p.overdue ? `quedó pendiente desde el ${formatDate(p.dueDate)}` : `le toca el ${formatDate(p.dueDate)}`;
  return `${hello} Te escribimos de ${p.clinicName}. A ${p.petName} ${when}: ${p.title}. ¿Querés que te reservemos un turno?`;
}

export function appointmentMessage(p: {
  ownerFirstName?: string | null;
  clinicName: string;
  petName: string;
  dayLabel: string; // "mañana", "hoy" o "el jueves 3 de diciembre"
  time: string; // "15:30"
}) {
  const hello = p.ownerFirstName ? `Hola ${p.ownerFirstName}!` : "Hola!";
  return `${hello} Te recordamos el turno de ${p.petName} ${p.dayLabel} a las ${p.time} hs en ${p.clinicName}. ¿Nos confirmás que vienen?`;
}

/** Email del aviso automático: el recordatorio del turno + links para confirmar o cancelar. */
export function appointmentNoticeMessage(p: Parameters<typeof appointmentMessage>[0] & { confirmUrl: string; cancelUrl: string }) {
  const hello = p.ownerFirstName ? `Hola ${p.ownerFirstName}!` : "Hola!";
  return [
    `${hello} Te recordamos el turno de ${p.petName} ${p.dayLabel} a las ${p.time} hs en ${p.clinicName}.`,
    `Confirmá que vienen: ${p.confirmUrl}`,
    `Si no pueden venir, cancelalo acá así liberamos el horario: ${p.cancelUrl}`,
  ].join("\n\n");
}

/** Aviso de saldo pendiente (WhatsApp). Tono amable, voseo. */
export function debtMessage(p: { ownerFirstName?: string | null; clinicName: string; amountLabel: string; oldestDays?: number | null }) {
  const hello = p.ownerFirstName ? `Hola ${p.ownerFirstName}!` : "Hola!";
  const since = p.oldestDays && p.oldestDays > 30 ? ` de hace ${p.oldestDays} días` : "";
  return `${hello} Te escribimos de ${p.clinicName}. Te recordamos que tenés un saldo pendiente${since} de ${p.amountLabel}. Cuando puedas pasar o hacernos una transferencia, nos avisás y lo dejamos al día. ¡Gracias!`;
}

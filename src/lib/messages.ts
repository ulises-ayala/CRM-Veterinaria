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

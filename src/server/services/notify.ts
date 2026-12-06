import type { PrismaClient } from "@prisma/client";
import type { NotificationChannel } from "@/server/notifications/types";
import { addDays, diffInDays, formatDayName, formatTime, todayDate, toDateOnly } from "@/lib/dates";
import { appointmentNoticeMessage, reminderMessage } from "@/lib/messages";
import { issueAppointmentTokens } from "./appointment-tokens";

export interface NotifySummary {
  clinics: number;
  remindersSent: number;
  appointmentsSent: number;
  failed: number;
  /** Dueños sin email: quedan PENDING para avisar por WhatsApp desde el panel. */
  skippedNoEmail: number;
}

/**
 * Job de avisos (PLAN 4.3). Por cada clínica:
 *  - Recordatorios PENDING con vencimiento <= hoy + reminderLeadDays (incluye vencidos) → email al dueño
 *    principal, guarda Notification y marca NOTIFIED.
 *  - Turnos (SCHEDULED/CONFIRMED) que empiezan dentro de `clinic.noticeLeadHours` (default 24 h) → un email con
 *    links firmados de confirmar/cancelar; no se repite si ya hay una Notification EMAIL SENT.
 * Idempotente: correrlo dos veces seguidas no reenvía nada. Un envío FALLIDO guarda Notification FAILED
 * y deja todo como estaba para reintentar en la próxima corrida.
 */
export async function runNotifications(
  db: PrismaClient,
  channel: NotificationChannel,
  opts: { now?: Date; clinicId?: string; baseUrl?: string } = {},
): Promise<NotifySummary> {
  const now = opts.now ?? new Date();
  const baseUrl = (opts.baseUrl ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const summary: NotifySummary = { clinics: 0, remindersSent: 0, appointmentsSent: 0, failed: 0, skippedNoEmail: 0 };
  const clinics = await db.clinic.findMany({ where: opts.clinicId ? { id: opts.clinicId } : {} });

  for (const clinic of clinics) {
    summary.clinics++;
    const today = todayDate(clinic.timezone, now);
    const petInclude = { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" as const } } };

    // ── Recordatorios en ventana
    const reminders = await db.reminder.findMany({
      where: {
        clinicId: clinic.id,
        status: "PENDING",
        dueDate: { lte: addDays(today, clinic.reminderLeadDays) },
        pet: { deceased: false },
      },
      include: { pet: { include: petInclude } },
      orderBy: { dueDate: "asc" },
    });
    for (const r of reminders) {
      const owner = r.pet.owners.find((o) => o.owner.email)?.owner;
      if (!owner?.email) {
        summary.skippedNoEmail++;
        continue;
      }
      const body = reminderMessage({
        ownerFirstName: owner.firstName,
        clinicName: clinic.name,
        petName: r.pet.name,
        title: r.title,
        dueDate: r.dueDate,
        overdue: r.dueDate < today,
      });
      const res = await safeSend(channel, owner.email, { subject: `${r.pet.name}: ${r.title}`, body });
      await db.$transaction(async (tx) => {
        await tx.notification.create({
          data: { clinicId: clinic.id, ownerId: owner.id, reminderId: r.id, channel: channel.name, status: res.ok ? "SENT" : "FAILED", body },
        });
        if (res.ok) await tx.reminder.update({ where: { id: r.id }, data: { status: "NOTIFIED", notifiedAt: now } });
      });
      if (res.ok) summary.remindersSent++;
      else summary.failed++;
    }

    // ── Aviso de turnos: los que empiezan dentro de la anticipación de la clínica (default 24 h)
    const horizon = new Date(now.getTime() + clinic.noticeLeadHours * 3_600_000);
    const appointments = await db.appointment.findMany({
      where: { clinicId: clinic.id, startsAt: { gt: now, lte: horizon }, status: { in: ["SCHEDULED", "CONFIRMED"] }, pet: { deceased: false } },
      include: { pet: { include: petInclude }, notifications: { where: { channel: channel.name, status: "SENT" }, select: { id: true } } },
      orderBy: { startsAt: "asc" },
    });
    for (const a of appointments) {
      // Idempotente: con un aviso SENT por este canal no se vuelve a mandar.
      if (a.notifications.length > 0) continue;
      const owner = a.pet.owners.find((o) => o.owner.email)?.owner;
      if (!owner?.email) {
        summary.skippedNoEmail++;
        continue;
      }
      const tokens = await issueAppointmentTokens(db, a.id, a.startsAt);
      const link = (t: string) => `${baseUrl}/c/${clinic.slug}/turno?t=${t}`;
      const time = formatTime(a.startsAt, clinic.timezone);
      const dayLabel = appointmentDayLabel(a.startsAt, today, clinic.timezone);
      const body = appointmentNoticeMessage({
        ownerFirstName: owner.firstName,
        clinicName: clinic.name,
        petName: a.pet.name,
        dayLabel,
        time,
        confirmUrl: link(tokens.CONFIRM),
        cancelUrl: link(tokens.CANCEL),
      });
      const res = await safeSend(channel, owner.email, { subject: `Turno de ${a.pet.name} ${dayLabel} a las ${time} hs`, body });
      await db.notification.create({
        data: { clinicId: clinic.id, ownerId: owner.id, appointmentId: a.id, channel: channel.name, status: res.ok ? "SENT" : "FAILED", body },
      });
      if (res.ok) summary.appointmentsSent++;
      else summary.failed++;
    }
  }
  return summary;
}

/** "hoy", "mañana" o "el jueves 3 de diciembre", según el día local del turno. */
export function appointmentDayLabel(startsAt: Date, today: Date, timeZone: string): string {
  const day = toDateOnly(startsAt, timeZone);
  const n = diffInDays(day, today);
  return n === 0 ? "hoy" : n === 1 ? "mañana" : `el ${formatDayName(day)}`;
}

async function safeSend(channel: NotificationChannel, to: string, message: { subject?: string; body: string }) {
  try {
    return await channel.send(to, message);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "error" };
  }
}

/** Historial de avisos de un dueño. */
export async function listOwnerNotifications(db: PrismaClient, clinicId: string, ownerId: string, take = 12) {
  return db.notification.findMany({
    where: { clinicId, ownerId },
    orderBy: { sentAt: "desc" },
    take,
    include: { reminder: { select: { title: true, pet: { select: { id: true, name: true } } } }, appointment: { select: { startsAt: true, pet: { select: { id: true, name: true } } } } },
  });
}

/** Historial de avisos que tienen que ver con una mascota (recordatorios o turnos suyos). */
export async function listPetNotifications(db: PrismaClient, clinicId: string, petId: string, take = 12) {
  return db.notification.findMany({
    where: { clinicId, OR: [{ reminder: { petId } }, { appointment: { petId } }] },
    orderBy: { sentAt: "desc" },
    take,
    include: { owner: { select: { firstName: true, lastName: true } }, reminder: { select: { title: true } }, appointment: { select: { startsAt: true, reason: true } } },
  });
}

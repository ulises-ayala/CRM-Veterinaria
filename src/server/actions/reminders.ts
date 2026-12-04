"use server";

import { z } from "zod";
import { db } from "@/server/db";
import { requireStaff } from "@/server/auth/staff";
import { dateInput, manualReminderSchema } from "@/lib/schemas";
import { cancelReminder, createManualReminder, markReminderNotified, markRemindersNotified, postponeReminder } from "@/server/services/reminders";
import { formatDate } from "@/lib/dates";
import { formObject, run } from "./util";

export async function createReminderAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = manualReminderSchema.parse(formObject(fd));
    const r = await createManualReminder(db, { clinicId, ...input });
    return { dueDate: formatDate(r.dueDate) };
  });
}

export async function postponeReminderAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const dueDate = dateInput.parse(fd.get("dueDate"));
    const r = await postponeReminder(db, clinicId, id, dueDate);
    return { dueDate: formatDate(r.dueDate) };
  });
}

export async function cancelReminderAction(id: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    await cancelReminder(db, clinicId, id);
    return {};
  });
}

/** channel = null → "marcar avisado" a mano (sin Notification). WHATSAPP → registra el aviso. */
export async function notifyReminderAction(id: string, channel: "WHATSAPP" | null, ownerId: string | null, body: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const c = z.enum(["WHATSAPP"]).nullable().parse(channel);
    await markReminderNotified(db, clinicId, id, c ? { channel: c, ownerId, body } : undefined);
    return {};
  });
}

/** Marca varios recordatorios como avisados de una vez (selección múltiple de la bandeja). */
export async function notifyRemindersBulkAction(ids: string[]) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const list = z.array(z.string().min(1)).min(1).max(200).parse(ids);
    const count = await markRemindersNotified(db, clinicId, list);
    return { count };
  });
}

"use server";

import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { appointmentSchema, appointmentStatusSchema, parseAppointmentStart } from "@/lib/appointments";
import { formatDateTime } from "@/lib/dates";
import {
  createAppointment,
  deleteAppointment,
  recordAppointmentNotice,
  setAppointmentStatus,
  updateAppointment,
} from "@/server/services/appointments";
import { DomainError } from "@/server/services/events";
import type { ActionResult } from "@/lib/schemas";
import { formObject, run } from "./util";

async function parse(fd: FormData, timeZone: string) {
  const input = appointmentSchema.parse(formObject(fd));
  const startsAt = parseAppointmentStart(input.date, input.time, timeZone);
  if (!startsAt) throw new DomainError("La fecha u hora del turno no es válida.");
  return { ...input, startsAt };
}

export async function createAppointmentAction(fd: FormData) {
  return run(async () => {
    const { clinicId, clinic } = await requireStaff();
    const i = await parse(fd, clinic.timezone);
    const a = await createAppointment(db, { clinicId, ...i });
    return { label: formatDateTime(a.startsAt, clinic.timezone) };
  });
}

export async function updateAppointmentAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId, clinic } = await requireStaff();
    const i = await parse(fd, clinic.timezone);
    const a = await updateAppointment(db, id, { clinicId, ...i });
    return { label: formatDateTime(a.startsAt, clinic.timezone) };
  });
}

export async function setAppointmentStatusAction(id: string, status: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    await setAppointmentStatus(db, clinicId, id, appointmentStatusSchema.parse(status));
    return {};
  });
}

export async function deleteAppointmentAction(id: string): Promise<ActionResult> {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    await deleteAppointment(db, clinicId, id);
    return {};
  });
}

export async function noticeAppointmentAction(id: string, ownerId: string, body: string): Promise<ActionResult> {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const o = z.string().min(1).parse(ownerId);
    await recordAppointmentNotice(db, clinicId, id, { ownerId: o, body: body.slice(0, 1000) });
    return {};
  });
}

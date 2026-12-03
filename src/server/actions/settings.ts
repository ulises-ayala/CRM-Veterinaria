"use server";

import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/staff";
import { clinicSchema, eventTypeSchema, passwordSchema, roleSchema, staffCreateSchema } from "@/lib/settings-schemas";
import { updateClinic } from "@/server/services/clinic";
import { createEventType, deleteEventType, updateEventType } from "@/server/services/settings";
import { changeStaffRole, createStaff, deleteStaff, resetStaffPassword } from "@/server/services/staff-users";
import { formObject, run } from "./util";

/** Todas las acciones exigen rol ADMIN (requirePermission("configure")) y usan el clinicId de la sesión. */

export async function updateClinicAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const input = clinicSchema.parse(formObject(fd));
    const c = await updateClinic(db, clinicId, input);
    return { name: c.name };
  });
}

function eventTypeInput(fd: FormData) {
  return eventTypeSchema.parse({ ...formObject(fd), species: fd.getAll("species") });
}

export async function createEventTypeAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const t = await createEventType(db, clinicId, eventTypeInput(fd));
    return { name: t.name };
  });
}

export async function updateEventTypeAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const t = await updateEventType(db, clinicId, id, eventTypeInput(fd));
    return { name: t.name };
  });
}

export async function deleteEventTypeAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    await deleteEventType(db, clinicId, id);
    return {};
  });
}

export async function createStaffAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const u = await createStaff(db, clinicId, staffCreateSchema.parse(formObject(fd)));
    return { name: u.name };
  });
}

export async function changeStaffRoleAction(id: string, role: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const u = await changeStaffRole(db, clinicId, id, roleSchema.parse(role));
    return { name: u.name };
  });
}

export async function resetStaffPasswordAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    return resetStaffPassword(db, clinicId, id, passwordSchema.parse(fd.get("password")));
  });
}

export async function deleteStaffAction(id: string) {
  return run(async () => {
    const { clinicId, user } = await requirePermission("configure");
    return deleteStaff(db, clinicId, user.id, id);
  });
}

"use server";

import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { eventSchema, petSchema } from "@/lib/schemas";
import { addPetOwner, createPet, deletePet, removePetOwner, setPrimaryOwner, updatePet } from "@/server/services/pets";
import { createEvent } from "@/server/services/events";
import { formatDate } from "@/lib/dates";
import { formObject, run } from "./util";

export async function createPetAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const ownerId = z.string().min(1, "Elegí el dueño o la dueña").parse(fd.get("ownerId"));
    const input = petSchema.parse(formObject(fd));
    const pet = await createPet(db, clinicId, ownerId, input);
    return { id: pet.id, name: pet.name };
  });
}

export async function updatePetAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = petSchema.parse(formObject(fd));
    const pet = await updatePet(db, clinicId, id, input);
    return { id: pet.id, name: pet.name };
  });
}

export async function deletePetAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    await deletePet(db, clinicId, id);
    return {};
  });
}

export async function addPetOwnerAction(petId: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const ownerId = z.string().min(1, "Elegí un dueño").parse(fd.get("ownerId"));
    const owner = await addPetOwner(db, clinicId, petId, ownerId);
    return { name: `${owner.firstName} ${owner.lastName}` };
  });
}

export async function removePetOwnerAction(petId: string, ownerId: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    await removePetOwner(db, clinicId, petId, ownerId);
    return {};
  });
}

export async function setPrimaryOwnerAction(petId: string, ownerId: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    await setPrimaryOwner(db, clinicId, petId, ownerId);
    return {};
  });
}

/** Registra un evento aplicando la regla 4.1 y devuelve lo necesario para el toast. */
export async function createEventAction(fd: FormData) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const input = eventSchema.parse(formObject(fd));
    const res = await createEvent(db, { ...input, clinicId, staffUserId: user.id });
    const type = await db.eventType.findUniqueOrThrow({ where: { id: res.event.eventTypeId } });
    return {
      typeName: type.name,
      nextDue: res.nextReminder ? formatDate(res.nextReminder.dueDate) : null,
      closedCount: res.closedReminders.length,
      weightSaved: res.weightRecord != null,
    };
  });
}

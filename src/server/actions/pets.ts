"use server";

import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { eventSchema, petSchema } from "@/lib/schemas";
import { addPetOwner, createPet, deletePet, removePetOwner, setPrimaryOwner, updatePet } from "@/server/services/pets";
import { createEvent, updateEventDetails } from "@/server/services/events";
import { deleteAttachment } from "@/server/services/attachments";
import { transferPet } from "@/server/services/transfers";
import { newOwnerSchema } from "@/lib/onboarding-schemas";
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
      eventId: res.event.id,
      typeName: type.name,
      nextDue: res.nextReminder ? formatDate(res.nextReminder.dueDate) : null,
      closedCount: res.closedReminders.length,
      weightSaved: res.weightRecord != null,
    };
  });
}

const eventEditSchema = z.object({
  notes: z.string().trim().max(1000, "Máximo 1000 caracteres").optional().transform((v) => v || null),
  batch: z.string().trim().max(40, "Máximo 40 caracteres").optional().transform((v) => v || null),
});

export async function updateEventAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = eventEditSchema.parse(formObject(fd));
    await updateEventDetails(db, clinicId, id, input);
    return {};
  });
}

/** Borrar adjuntos: solo ADMIN y VET (permiso "delete"). */
export async function deleteAttachmentAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    const att = await deleteAttachment(db, clinicId, id);
    return { fileName: att.fileName };
  });
}

const transferSchema = z.object({
  mode: z.enum(["existing", "new"]),
  keepPrevious: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  note: z.string().trim().max(300).optional(),
});

export async function transferPetAction(petId: string, fd: FormData) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const base = transferSchema.parse(formObject(fd));
    let to: Parameters<typeof transferPet>[3]["to"];
    if (base.mode === "existing") {
      to = { mode: "existing", ownerId: z.string().min(1, "Elegí el nuevo dueño o dueña").parse(fd.get("ownerId")) };
    } else {
      const o = newOwnerSchema.parse(formObject(fd));
      to = { mode: "new", owner: { firstName: o.firstName, lastName: o.lastName, phone: o.phone, email: o.email, dni: o.dni, address: o.address } };
    }
    const res = await transferPet(db, clinicId, petId, { to, keepPrevious: base.keepPrevious, note: base.note, staffUserId: user.id });
    return { ownerName: `${res.toOwner.firstName} ${res.toOwner.lastName}`, ownerCreated: res.ownerCreated };
  });
}

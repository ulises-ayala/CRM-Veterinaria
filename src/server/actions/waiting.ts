"use server";

import { z } from "zod";
import { db } from "@/server/db";
import { requireStaff } from "@/server/auth/staff";
import { TICKET_PRIORITIES, TICKET_STATUSES, SERVICE_AREAS } from "@/lib/constants";
import { changeTicketStatus, checkIn, markTicketRead, postTicketMessage } from "@/server/services/waiting";
import { run } from "./util";

/** Sala de espera: la usan todos los roles. El clinicId sale siempre de la sesión. */

const checkInSchema = z.object({
  petId: z.string().min(1, "Elegí la mascota").optional(),
  appointmentId: z.string().min(1).optional(),
  serviceTypeId: z.string().min(1).optional(),
  area: z.enum(SERVICE_AREAS).optional(),
  priority: z.enum(TICKET_PRIORITIES).default("NORMAL"),
  note: z.string().max(300, "Máximo 300 caracteres").optional(),
});

export async function checkInAction(raw: z.input<typeof checkInSchema>) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const i = checkInSchema.parse(raw);
    if (!i.petId && !i.appointmentId) throw new z.ZodError([{ code: "custom", path: ["petId"], message: "Elegí la mascota", input: undefined }]);
    const t = await checkIn(db, {
      clinicId,
      petId: i.petId ?? "",
      appointmentId: i.appointmentId,
      serviceTypeId: i.serviceTypeId,
      area: i.area,
      priority: i.priority,
      note: i.note,
      createdById: user.id,
    });
    const pet = await db.pet.findUniqueOrThrow({ where: { id: t.petId }, select: { name: true } });
    return { petName: pet.name, ticketId: t.id };
  });
}

export async function changeTicketStatusAction(id: string, to: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    const status = z.enum(TICKET_STATUSES).parse(to);
    const t = await changeTicketStatus(db, { clinicId, id, to: status, actorId: user.id, actorRole: user.role });
    const pet = await db.pet.findUniqueOrThrow({ where: { id: t.petId }, select: { name: true } });
    return { petName: pet.name };
  });
}

export async function postTicketMessageAction(ticketId: string, body: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    await postTicketMessage(db, { clinicId, ticketId, authorId: user.id, body });
    return {};
  });
}

export async function markTicketReadAction(ticketId: string) {
  return run(async () => {
    const { clinicId, user } = await requireStaff();
    await markTicketRead(db, clinicId, ticketId, user.id);
    return {};
  });
}

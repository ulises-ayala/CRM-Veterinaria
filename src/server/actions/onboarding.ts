"use server";

import { db } from "@/server/db";
import { requireStaff } from "@/server/auth/staff";
import { registerPetSchema, type RegisterPetPayload } from "@/lib/onboarding-schemas";
import { registerPetWithHealth, recentOwners, searchOwners } from "@/server/services/onboarding";
import { todayDate, formatDate } from "@/lib/dates";
import { run } from "./util";

/** Alta guiada de mascota (con dueño nuevo o existente y sus vacunas). El clinicId sale de la sesión. */
export async function registerPetAction(payload: RegisterPetPayload) {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    const input = registerPetSchema.parse(payload);
    const res = await registerPetWithHealth(db, { clinicId, staffUserId: user.id, today: todayDate(clinic.timezone), input });
    const next = res.nextReminders[0];
    return {
      petId: res.petId,
      petName: res.petName,
      ownerId: res.ownerId,
      next: next ? { title: next.title, dueLabel: formatDate(next.dueDate) } : null,
    };
  });
}

export async function searchOwnersAction(q: string) {
  const { clinicId } = await requireStaff();
  if (typeof q !== "string" || q.length > 80) return [];
  return searchOwners(db, clinicId, q);
}

export async function recentOwnersAction() {
  const { clinicId } = await requireStaff();
  return recentOwners(db, clinicId);
}

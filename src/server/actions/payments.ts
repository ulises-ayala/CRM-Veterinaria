"use server";

import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { paymentSchema, type ActionResult } from "@/lib/schemas";
import { formatARS } from "@/lib/money";
import {
  createPayment,
  deletePayment,
  getPayment,
  resolvePaidAt,
  updatePayment,
} from "@/server/services/payments";
import { DomainError } from "@/server/services/events";
import { formObject, run } from "./util";

export async function createPaymentAction(fd: FormData): Promise<ActionResult<{ amountLabel: string }>> {
  return run(async () => {
    const { clinicId, clinic, user } = await requireStaff();
    const i = paymentSchema.parse(formObject(fd));
    const paidAt = resolvePaidAt(i.date, clinic.timezone);
    if (!paidAt) throw new DomainError("La fecha del cobro no es válida.");
    const p = await createPayment(
      db,
      { clinicId, amountCents: i.amount, category: i.category, method: i.method, description: i.description, paidAt, ownerId: i.ownerId, petId: i.petId, createdById: user.id },
      clinic.timezone,
    );
    return { amountLabel: formatARS(p.amountCents) };
  });
}

export async function updatePaymentAction(id: string, fd: FormData): Promise<ActionResult<{ amountLabel: string }>> {
  return run(async () => {
    const { clinicId, clinic } = await requireStaff();
    const i = paymentSchema.parse(formObject(fd));
    const existing = await getPayment(db, clinicId, id);
    if (!existing) throw new DomainError("El cobro no existe.");
    const paidAt = resolvePaidAt(i.date, clinic.timezone, { existing: existing.paidAt });
    if (!paidAt) throw new DomainError("La fecha del cobro no es válida.");
    const p = await updatePayment(
      db,
      id,
      { clinicId, amountCents: i.amount, category: i.category, method: i.method, description: i.description, paidAt, ownerId: i.ownerId, petId: i.petId },
      clinic.timezone,
    );
    return { amountLabel: formatARS(p.amountCents) };
  });
}

/** Borrar cobros: solo ADMIN y VET (mismo criterio que el resto de los borrados). */
export async function deletePaymentAction(id: string): Promise<ActionResult> {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    await deletePayment(db, clinicId, id);
    return {};
  });
}

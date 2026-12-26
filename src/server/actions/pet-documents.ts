"use server";

import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { consentSchema, prescriptionSchema } from "@/lib/pet-documents";
import { createConsent, createPrescription, deletePetDocument } from "@/server/services/pet-documents";
import { run } from "./util";

export async function createPrescriptionAction(input: unknown) {
  return run(async () => {
    const { clinicId } = await requirePermission("prescribe");
    const { id } = await createPrescription(db, clinicId, prescriptionSchema.parse(input));
    return { id };
  });
}

export async function createConsentAction(input: unknown) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const { id } = await createConsent(db, clinicId, consentSchema.parse(input));
    return { id };
  });
}

export async function deletePetDocumentAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    await deletePetDocument(db, clinicId, String(id));
    return {};
  });
}

import type { PrismaClient } from "@prisma/client";
import type { ClinicInput } from "@/lib/settings-schemas";

export async function updateClinic(db: PrismaClient, clinicId: string, input: ClinicInput) {
  return db.clinic.update({
    where: { id: clinicId },
    data: {
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address,
      reminderLeadDays: input.reminderLeadDays,
      primaryColor: input.primaryColor,
      logoUrl: input.logoUrl,
    },
  });
}

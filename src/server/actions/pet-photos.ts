"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { requireStaff } from "@/server/auth/staff";
import { removePetPhoto, savePetPhoto } from "@/server/services/pet-photos";
import { DomainError } from "@/server/services/events";
import { run } from "./util";

export async function uploadPetPhotoAction(petId: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const file = fd.get("photo");
    if (!(file instanceof File) || file.size === 0) throw new DomainError("Elegí una foto.");
    const { photoUrl } = await savePetPhoto(db, clinicId, petId, { bytes: Buffer.from(await file.arrayBuffer()), type: file.type });
    revalidatePath(`/panel/mascotas/${petId}`);
    revalidatePath("/panel/mascotas");
    return { photoUrl };
  });
}

export async function removePetPhotoAction(petId: string) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    await removePetPhoto(db, clinicId, petId);
    revalidatePath(`/panel/mascotas/${petId}`);
    revalidatePath("/panel/mascotas");
    return {};
  });
}

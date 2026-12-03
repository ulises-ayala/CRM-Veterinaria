"use server";

import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { ownerSchema } from "@/lib/schemas";
import { createOwner, deleteOwner, updateOwner } from "@/server/services/owners";
import { fullName } from "@/lib/format";
import { formObject, run } from "./util";

export async function createOwnerAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = ownerSchema.parse(formObject(fd));
    const owner = await createOwner(db, clinicId, input);
    return { id: owner.id, name: fullName(owner) };
  });
}

export async function updateOwnerAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = ownerSchema.parse(formObject(fd));
    const owner = await updateOwner(db, clinicId, id, input);
    return { id: owner.id, name: fullName(owner) };
  });
}

export async function deleteOwnerAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    await deleteOwner(db, clinicId, id);
    return {};
  });
}

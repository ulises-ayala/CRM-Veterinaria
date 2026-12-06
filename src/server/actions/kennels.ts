"use server";

import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/staff";
import { kennelSchema } from "@/lib/stay-schemas";
import { createKennel, deleteKennel, moveKennel, updateKennel } from "@/server/services/kennels";
import { formObject, run } from "./util";

/** Jaulas: configuración solo para ADMIN. */

export async function createKennelAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const k = await createKennel(db, clinicId, kennelSchema.parse(formObject(fd)));
    return { name: k.name };
  });
}

export async function updateKennelAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    const k = await updateKennel(db, clinicId, id, kennelSchema.parse(formObject(fd)));
    return { name: k.name };
  });
}

export async function deleteKennelAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    await deleteKennel(db, clinicId, id);
    return {};
  });
}

export async function moveKennelAction(id: string, direction: "up" | "down") {
  return run(async () => {
    const { clinicId } = await requirePermission("configure");
    await moveKennel(db, clinicId, id, direction === "up" ? "up" : "down");
    return {};
  });
}

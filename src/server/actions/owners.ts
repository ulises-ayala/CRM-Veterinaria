"use server";

import { db } from "@/server/db";
import { requirePermission, requireStaff } from "@/server/auth/staff";
import { ownerSchema } from "@/lib/schemas";
import { z } from "zod";
import { SEGMENT_COLORS } from "@/lib/constants";
import { createOwner, createSegment, deleteOwner, deleteSegment, updateOwner } from "@/server/services/owners";
import { fullName } from "@/lib/format";
import { formObject, run } from "./util";

const segmentIdsOf = (fd: FormData) => fd.getAll("segmentIds").filter((v): v is string => typeof v === "string" && v.length > 0);

export async function createOwnerAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = ownerSchema.parse(formObject(fd));
    const owner = await createOwner(db, clinicId, input, segmentIdsOf(fd));
    return { id: owner.id, name: fullName(owner) };
  });
}

export async function updateOwnerAction(id: string, fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const input = ownerSchema.parse(formObject(fd));
    // El formulario completo de edición siempre manda el campo "segmentsSent": sin él no se tocan los segmentos.
    const owner = await updateOwner(db, clinicId, id, input, fd.has("segmentsSent") ? segmentIdsOf(fd) : undefined);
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

export async function createSegmentAction(fd: FormData) {
  return run(async () => {
    const { clinicId } = await requireStaff();
    const name = z.string().trim().min(1, "Escribí el nombre del segmento").parse(fd.get("name"));
    const color = z.string().parse(fd.get("color") ?? SEGMENT_COLORS[0]);
    const seg = await createSegment(db, clinicId, name, color);
    return { id: seg.id, name: seg.name, color: seg.color };
  });
}

export async function deleteSegmentAction(id: string) {
  return run(async () => {
    const { clinicId } = await requirePermission("delete");
    await deleteSegment(db, clinicId, id);
    return {};
  });
}

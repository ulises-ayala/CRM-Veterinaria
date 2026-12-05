import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./events";

export type TransferTarget =
  | { mode: "existing"; ownerId: string }
  | { mode: "new"; owner: { firstName: string; lastName: string; phone: string | null; email: string | null; dni: string | null; address: string | null } };

export interface TransferInput {
  to: TransferTarget;
  /** true = el dueño anterior queda como co-dueño; false = se quita su vínculo. */
  keepPrevious: boolean;
  note?: string | null;
  staffUserId?: string | null;
}

/**
 * Transfiere una mascota a otro dueño, todo en una transacción:
 *  - el nuevo dueño pasa a ser el PRINCIPAL (si ya era co-dueño, se lo asciende);
 *  - el dueño principal anterior se queda como co-dueño (keepPrevious) o se le quita el vínculo;
 *  - los demás co-dueños no se tocan;
 *  - se registra un PetTransfer. La historia clínica, pesos, recordatorios y cobros siguen con la mascota.
 */
export async function transferPet(db: PrismaClient, clinicId: string, petId: string, input: TransferInput) {
  return db.$transaction(async (tx) => {
    const pet = await tx.pet.findFirst({ where: { id: petId, clinicId }, include: { owners: true } });
    if (!pet) throw new DomainError("La mascota no existe.");

    let toOwnerId: string;
    let created = false;
    if (input.to.mode === "existing") {
      const target = await tx.owner.findFirst({ where: { id: input.to.ownerId, clinicId } });
      if (!target) throw new DomainError("El nuevo dueño no existe.");
      toOwnerId = target.id;
    } else {
      const o = input.to.owner;
      if (o.email && (await tx.owner.findFirst({ where: { clinicId, email: o.email } }))) {
        throw new DomainError("Ya hay un dueño registrado con ese email.");
      }
      toOwnerId = (await tx.owner.create({ data: { ...o, clinicId } })).id;
      created = true;
    }

    const previous = pet.owners.find((o) => o.isPrimary) ?? pet.owners[0] ?? null;
    if (previous?.ownerId === toOwnerId) throw new DomainError("Esa persona ya es la dueña principal de la mascota.");

    await tx.petOwner.updateMany({ where: { petId }, data: { isPrimary: false } });
    const linked = pet.owners.some((o) => o.ownerId === toOwnerId);
    if (linked) {
      await tx.petOwner.update({ where: { petId_ownerId: { petId, ownerId: toOwnerId } }, data: { isPrimary: true } });
    } else {
      await tx.petOwner.create({ data: { petId, ownerId: toOwnerId, isPrimary: true } });
    }
    if (previous && !input.keepPrevious) {
      await tx.petOwner.delete({ where: { petId_ownerId: { petId, ownerId: previous.ownerId } } });
    }

    const transfer = await tx.petTransfer.create({
      data: {
        clinicId,
        petId,
        fromOwnerId: previous?.ownerId ?? null,
        toOwnerId,
        keptPrevious: !!previous && input.keepPrevious,
        note: input.note?.trim() || null,
        createdById: input.staffUserId ?? null,
      },
    });
    const toOwner = await tx.owner.findUniqueOrThrow({ where: { id: toOwnerId } });
    return { transfer, toOwner, ownerCreated: created, fromOwnerId: previous?.ownerId ?? null };
  });
}

export async function listPetTransfers(db: PrismaClient, clinicId: string, petId: string) {
  return db.petTransfer.findMany({
    where: { clinicId, petId },
    orderBy: { createdAt: "desc" },
    include: { fromOwner: true, toOwner: true, createdBy: { select: { name: true } } },
  });
}

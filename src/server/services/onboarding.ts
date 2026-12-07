import type { PrismaClient } from "@prisma/client";
import type { RegisterPetInput } from "@/lib/onboarding-schemas";
import { DomainError, applyEvent } from "./events";

export interface PlanItem {
  id: string;
  name: string;
  category: string;
  species: string[]; // vacío = todas
  repeatEveryDays: number;
}

/** Ítems del plan sanitario que generan recordatorio (los que tiene sentido preguntar en el alta). */
export async function getHealthPlan(db: PrismaClient, clinicId: string): Promise<PlanItem[]> {
  const types = await db.eventType.findMany({
    where: { clinicId, active: true, repeatEveryDays: { not: null } },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  return types.map((t) => ({
    id: t.id,
    name: t.name,
    category: t.category,
    species: t.species ? t.species.split(",").filter(Boolean) : [],
    repeatEveryDays: t.repeatEveryDays as number,
  }));
}

export interface OwnerHit {
  id: string;
  name: string;
  dni: string | null;
  phone: string | null;
  pets: { name: string; species: string; photoUrl: string | null }[];
}

/** Últimos dueños cargados: sugerencias del paso 1 antes de escribir. */
export async function recentOwners(db: PrismaClient, clinicId: string, limit = 5): Promise<OwnerHit[]> {
  const owners = await db.owner.findMany({
    where: { clinicId },
    orderBy: [{ createdAt: "desc" }, { lastName: "asc" }],
    take: limit,
    include: { pets: { include: { pet: { select: { name: true, species: true, photoUrl: true } } }, take: 4 } },
  });
  return owners.map(toHit);
}

function toHit(o: { id: string; firstName: string; lastName: string; dni: string | null; phone: string | null; pets: { pet: OwnerHit["pets"][number] }[] }): OwnerHit {
  return { id: o.id, name: `${o.firstName} ${o.lastName}`.trim(), dni: o.dni, phone: o.phone, pets: o.pets.map((p) => p.pet) };
}

/** Búsqueda de dueños para el paso 1 del alta (nombre, apellido, DNI, teléfono). */
export async function searchOwners(db: PrismaClient, clinicId: string, q: string, limit = 8): Promise<OwnerHit[]> {
  const term = q.trim();
  if (!term) return [];
  const words = term.split(/\s+/).filter(Boolean).slice(0, 4);
  const owners = await db.owner.findMany({
    where: {
      clinicId,
      AND: words.map((w) => ({
        OR: [{ firstName: { contains: w, mode: "insensitive" as const } }, { lastName: { contains: w, mode: "insensitive" as const } }, { dni: { contains: w, mode: "insensitive" as const } }, { phone: { contains: w, mode: "insensitive" as const } }],
      })),
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: limit,
    include: { pets: { include: { pet: { select: { name: true, species: true, photoUrl: true } } }, take: 4 } },
  });
  return owners.map(toHit);
}

export interface RegisterPetResult {
  ownerId: string;
  ownerCreated: boolean;
  petId: string;
  petName: string;
  /** Próximos recordatorios generados por las vacunas cargadas (el más cercano primero). */
  nextReminders: { title: string; dueDate: Date }[];
}

/**
 * Alta guiada: dueño (si es nuevo) + mascota + vínculo + peso inicial + un evento por cada ítem
 * de salud marcado, todo en UNA transacción. Los eventos pasan por `applyEvent` (regla 4.1), así que
 * los recordatorios se generan igual que al registrar un evento a mano.
 */
export async function registerPetWithHealth(
  db: PrismaClient,
  args: { clinicId: string; staffUserId?: string | null; today: Date; input: RegisterPetInput },
): Promise<RegisterPetResult> {
  const { clinicId, staffUserId = null, today, input } = args;
  const { owner: ownerInput, pet: petInput, health } = input;

  if (petInput.birthDate && petInput.birthDate.getTime() > today.getTime()) {
    throw new DomainError("La fecha de nacimiento no puede ser futura.");
  }
  const seen = new Set<string>();
  for (const h of health) {
    if (h.date.getTime() > today.getTime()) throw new DomainError("La fecha de aplicación no puede ser futura.");
    if (seen.has(h.eventTypeId)) throw new DomainError("Hay una vacuna repetida en la lista.");
    seen.add(h.eventTypeId);
  }

  return db.$transaction(async (tx) => {
    let ownerId: string;
    let ownerCreated = false;
    if (ownerInput.mode === "existing") {
      const owner = await tx.owner.findFirst({ where: { id: ownerInput.ownerId, clinicId } });
      if (!owner) throw new DomainError("El dueño no existe.");
      ownerId = owner.id;
    } else {
      if (ownerInput.email) {
        const dup = await tx.owner.findFirst({ where: { clinicId, email: ownerInput.email } });
        if (dup) throw new DomainError("Ya hay un dueño registrado con ese email.");
      }
      const owner = await tx.owner.create({
        data: {
          clinicId,
          firstName: ownerInput.firstName,
          lastName: ownerInput.lastName,
          phone: ownerInput.phone,
          email: ownerInput.email,
          dni: ownerInput.dni,
          address: ownerInput.address,
          locality: ownerInput.locality ?? null,
          notes: ownerInput.notes,
        },
      });
      ownerId = owner.id;
      ownerCreated = true;
    }

    const pet = await tx.pet.create({
      data: {
        clinicId,
        name: petInput.name,
        species: petInput.species,
        sex: petInput.sex,
        breed: petInput.breed,
        birthDate: petInput.birthDate,
        neutered: petInput.neutered,
        adopted: petInput.adopted,
        adoptedAt: petInput.adopted ? petInput.adoptedAt : null,
        photoUrl: petInput.photoUrl,
        owners: { create: { ownerId, isPrimary: true } },
      },
    });

    if (petInput.weightKg != null) {
      await tx.weightRecord.create({ data: { petId: pet.id, weightKg: petInput.weightKg, date: today, note: "Peso al dar de alta la ficha" } });
    }

    const nextReminders: { title: string; dueDate: Date }[] = [];
    for (const h of health) {
      const res = await applyEvent(tx, { clinicId, petId: pet.id, eventTypeId: h.eventTypeId, date: h.date, staffUserId, notes: "Cargada al dar de alta la ficha." });
      if (res.nextReminder) nextReminders.push({ title: res.nextReminder.title, dueDate: res.nextReminder.dueDate });
    }
    nextReminders.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

    return { ownerId, ownerCreated, petId: pet.id, petName: pet.name, nextReminders };
  });
}

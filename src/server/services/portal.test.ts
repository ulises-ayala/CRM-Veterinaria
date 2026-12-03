import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { getOwnerPet, listOwnerPets } from "./portal";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

describe("control de acceso del portal", () => {
  it("lista solo las mascotas vinculadas al dueño", async () => {
    const a = await seedClinic(db);
    const other = await db.owner.create({ data: { clinicId: a.clinic.id, firstName: "Otro", lastName: "Dueño" } });
    const otherPet = await db.pet.create({
      data: { clinicId: a.clinic.id, name: "Ajena", species: "CAT", sex: "FEMALE", owners: { create: { ownerId: other.id, isPrimary: true } } },
    });
    const mine = await listOwnerPets(db, a.clinic.id, a.owner.id);
    expect(mine.map((p) => p.id)).toEqual([a.pet.id]);
    expect(mine.some((p) => p.id === otherPet.id)).toBe(false);
  });

  it("una mascota ajena de la misma clínica no se puede abrir", async () => {
    const a = await seedClinic(db);
    const other = await db.owner.create({ data: { clinicId: a.clinic.id, firstName: "Otro", lastName: "Dueño" } });
    const otherPet = await db.pet.create({
      data: { clinicId: a.clinic.id, name: "Ajena", species: "CAT", sex: "FEMALE", owners: { create: { ownerId: other.id, isPrimary: true } } },
    });
    expect(await getOwnerPet(db, a.clinic.id, a.owner.id, otherPet.id)).toBeNull();
    expect(await getOwnerPet(db, a.clinic.id, a.owner.id, a.pet.id)).not.toBeNull();
  });

  it("una mascota de otra clínica no se puede abrir aunque se pase el clinicId propio", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    expect(await getOwnerPet(db, a.clinic.id, a.owner.id, b.pet.id)).toBeNull();
    expect(await getOwnerPet(db, b.clinic.id, a.owner.id, b.pet.id)).toBeNull();
    expect(await listOwnerPets(db, b.clinic.id, a.owner.id)).toEqual([]);
  });

  it("una mascota con dos dueños la ven los dos", async () => {
    const a = await seedClinic(db);
    const second = await db.owner.create({ data: { clinicId: a.clinic.id, firstName: "Segundo", lastName: "Dueño" } });
    await db.petOwner.create({ data: { petId: a.pet.id, ownerId: second.id, isPrimary: false } });
    expect(await getOwnerPet(db, a.clinic.id, second.id, a.pet.id)).not.toBeNull();
    expect(await listOwnerPets(db, a.clinic.id, second.id)).toHaveLength(1);
  });

  it("no expone notas internas de la mascota ni del personal", async () => {
    const a = await seedClinic(db);
    await db.pet.update({ where: { id: a.pet.id }, data: { notes: "interno" } });
    const pet = await getOwnerPet(db, a.clinic.id, a.owner.id, a.pet.id);
    expect(pet).not.toBeNull();
    expect(JSON.stringify(pet)).not.toContain("interno");
    expect(pet).not.toHaveProperty("notes");
    expect(pet).not.toHaveProperty("microchip");
  });

  it("solo trae recordatorios abiertos y turnos futuros activos", async () => {
    const a = await seedClinic(db);
    const now = new Date("2026-06-01T12:00:00Z");
    const day = 86_400_000;
    await db.reminder.createMany({
      data: [
        { clinicId: a.clinic.id, petId: a.pet.id, title: "abierto", dueDate: new Date(now.getTime() + day), status: "PENDING" },
        { clinicId: a.clinic.id, petId: a.pet.id, title: "cerrado", dueDate: new Date(now.getTime() + day), status: "DONE" },
        { clinicId: a.clinic.id, petId: a.pet.id, title: "cancelado", dueDate: new Date(now.getTime() + day), status: "CANCELLED" },
      ],
    });
    await db.appointment.createMany({
      data: [
        { clinicId: a.clinic.id, petId: a.pet.id, startsAt: new Date(now.getTime() + day), reason: "futuro", status: "SCHEDULED" },
        { clinicId: a.clinic.id, petId: a.pet.id, startsAt: new Date(now.getTime() + day), reason: "cancelado", status: "CANCELLED" },
        { clinicId: a.clinic.id, petId: a.pet.id, startsAt: new Date(now.getTime() - day), reason: "pasado", status: "DONE" },
      ],
    });
    const pet = await getOwnerPet(db, a.clinic.id, a.owner.id, a.pet.id, now);
    expect(pet!.reminders.map((r) => r.title)).toEqual(["abierto"]);
    expect(pet!.appointments.map((x) => x.reason)).toEqual(["futuro"]);
  });
});

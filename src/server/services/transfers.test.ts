import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { listPetTransfers, transferPet } from "./transfers";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const newOwner = (clinicId: string, firstName = "Beto") => db.owner.create({ data: { clinicId, firstName, lastName: "Nuevo" } });
const links = (petId: string) => db.petOwner.findMany({ where: { petId }, orderBy: { createdAt: "asc" } });

describe("transferir mascota", () => {
  it("al dueño existente: pasa a principal y el anterior se quita (keepPrevious=false)", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    const beto = await newOwner(clinic.id);
    const res = await transferPet(db, clinic.id, pet.id, { to: { mode: "existing", ownerId: beto.id }, keepPrevious: false });
    expect(res.fromOwnerId).toBe(owner.id);
    const l = await links(pet.id);
    expect(l.map((x) => [x.ownerId, x.isPrimary])).toEqual([[beto.id, true]]);
    const history = await listPetTransfers(db, clinic.id, pet.id);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ fromOwnerId: owner.id, toOwnerId: beto.id, keptPrevious: false });
  });

  it("keepPrevious=true: el anterior queda como co-dueño no principal", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    const beto = await newOwner(clinic.id);
    await transferPet(db, clinic.id, pet.id, { to: { mode: "existing", ownerId: beto.id }, keepPrevious: true, note: "  Se mudó  " });
    const l = await links(pet.id);
    expect(l.find((x) => x.ownerId === beto.id)?.isPrimary).toBe(true);
    expect(l.find((x) => x.ownerId === owner.id)?.isPrimary).toBe(false);
    expect((await listPetTransfers(db, clinic.id, pet.id))[0]).toMatchObject({ keptPrevious: true, note: "Se mudó" });
  });

  it("a un dueño nuevo: lo crea en la misma transacción; con email repetido no deja nada a medias", async () => {
    const { clinic, pet } = await seedClinic(db);
    await db.owner.create({ data: { clinicId: clinic.id, firstName: "X", lastName: "Y", email: "dup@x.com" } });
    const mk = (email: string | null) => ({ firstName: "Carla", lastName: "Nueva", phone: "1155550000", email, dni: null, address: null });
    await expect(transferPet(db, clinic.id, pet.id, { to: { mode: "new", owner: mk("dup@x.com") }, keepPrevious: false })).rejects.toThrow(/email/);
    expect(await db.owner.count({ where: { clinicId: clinic.id, firstName: "Carla" } })).toBe(0);
    expect((await links(pet.id)).length).toBe(1);
    const ok = await transferPet(db, clinic.id, pet.id, { to: { mode: "new", owner: mk(null) }, keepPrevious: false });
    expect(ok.ownerCreated).toBe(true);
    expect((await links(pet.id)).map((x) => x.ownerId)).toEqual([ok.toOwner.id]);
  });

  it("un co-dueño existente se asciende sin duplicar el vínculo", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    const beto = await newOwner(clinic.id);
    await db.petOwner.create({ data: { petId: pet.id, ownerId: beto.id, isPrimary: false } });
    await transferPet(db, clinic.id, pet.id, { to: { mode: "existing", ownerId: beto.id }, keepPrevious: true });
    const l = await links(pet.id);
    expect(l).toHaveLength(2);
    expect(l.filter((x) => x.isPrimary).map((x) => x.ownerId)).toEqual([beto.id]);
    expect(l.some((x) => x.ownerId === owner.id)).toBe(true);
  });

  it("no permite transferir al mismo dueño principal", async () => {
    const { clinic, owner, pet } = await seedClinic(db);
    await expect(transferPet(db, clinic.id, pet.id, { to: { mode: "existing", ownerId: owner.id }, keepPrevious: false })).rejects.toThrow(/ya es la dueña principal/);
  });

  it("multi-clínica: ni la mascota ni el dueño destino pueden ser de otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await expect(transferPet(db, b.clinic.id, a.pet.id, { to: { mode: "existing", ownerId: b.owner.id }, keepPrevious: false })).rejects.toThrow(/mascota no existe/);
    await expect(transferPet(db, a.clinic.id, a.pet.id, { to: { mode: "existing", ownerId: b.owner.id }, keepPrevious: false })).rejects.toThrow(/nuevo dueño no existe/);
    expect((await links(a.pet.id)).map((x) => x.ownerId)).toEqual([a.owner.id]);
  });

  it("conserva la historia clínica de la mascota", async () => {
    const { clinic, pet, consult } = await seedClinic(db);
    await db.event.create({ data: { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: new Date() } });
    const beto = await newOwner(clinic.id);
    await transferPet(db, clinic.id, pet.id, { to: { mode: "existing", ownerId: beto.id }, keepPrevious: false });
    expect(await db.event.count({ where: { petId: pet.id } })).toBe(1);
  });
});

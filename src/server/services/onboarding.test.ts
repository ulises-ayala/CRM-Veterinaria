import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { DomainError } from "./events";
import { getHealthPlan, recentOwners, registerPetWithHealth, searchOwners } from "./onboarding";
import { createTestDb, seedClinic } from "./test-utils";
import { registerPetSchema } from "@/lib/onboarding-schemas";
import { birthDateFromAge } from "@/lib/birth";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
const d = (s: string) => parseDateInput(s)!;
const TODAY = d("2026-12-03");

beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

function parse(raw: unknown) {
  return registerPetSchema.parse(raw);
}

const newOwner = { mode: "new" as const, firstName: "Marta", lastName: "Gómez", phone: "+54 9 11 5555-1234" };
const pet = { name: "Luna", species: "DOG" as const, sex: "FEMALE" as const, neutered: false };

describe("registerPetWithHealth", () => {
  it("crea dueño nuevo, mascota, vínculo principal, peso y eventos con sus recordatorios", async () => {
    const { clinic, vaccine } = await seedClinic(db);
    const res = await registerPetWithHealth(db, {
      clinicId: clinic.id,
      today: TODAY,
      input: parse({
        owner: newOwner,
        pet: { ...pet, weightKg: "12,4", birthDate: "2024-06-01", breed: "Labrador" },
        health: [{ eventTypeId: vaccine.id, date: "2026-12-03" }],
      }),
    });
    expect(res.ownerCreated).toBe(true);
    const created = await db.pet.findUniqueOrThrow({ where: { id: res.petId }, include: { owners: true, weights: true, events: true, reminders: true } });
    expect(created.clinicId).toBe(clinic.id);
    expect(created.breed).toBe("Labrador");
    expect(created.owners).toHaveLength(1);
    expect(created.owners[0]).toMatchObject({ ownerId: res.ownerId, isPrimary: true });
    expect(created.weights.map((w) => w.weightKg)).toEqual([12.4]);
    expect(created.events).toHaveLength(1);
    expect(created.reminders).toHaveLength(1);
    expect(created.reminders[0]).toMatchObject({ status: "PENDING", title: "Antirrábica", sourceEventId: created.events[0].id });
    expect(created.reminders[0].dueDate.toISOString().slice(0, 10)).toBe("2027-12-03");
    expect(res.nextReminders[0].title).toBe("Antirrábica");
  });

  it("usa un dueño existente sin duplicarlo", async () => {
    const { clinic, owner } = await seedClinic(db);
    const res = await registerPetWithHealth(db, {
      clinicId: clinic.id,
      today: TODAY,
      input: parse({ owner: { mode: "existing", ownerId: owner.id }, pet, health: [] }),
    });
    expect(res.ownerCreated).toBe(false);
    expect(res.ownerId).toBe(owner.id);
    expect(await db.owner.count({ where: { clinicId: clinic.id } })).toBe(1);
    expect(await db.reminder.count({ where: { petId: res.petId } })).toBe(0);
  });

  it("es transaccional: si una vacuna falla no queda ni dueño ni mascota", async () => {
    const { clinic } = await seedClinic(db);
    const other = await seedClinic(db);
    const before = await db.owner.count({ where: { clinicId: clinic.id } });
    await expect(
      registerPetWithHealth(db, {
        clinicId: clinic.id,
        today: TODAY,
        // tipo de evento de OTRA clínica → falla dentro de la transacción, después de crear dueño y mascota
        input: parse({ owner: newOwner, pet: { ...pet, name: "Fantasma" }, health: [{ eventTypeId: other.vaccine.id, date: "2026-12-03" }] }),
      }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(await db.owner.count({ where: { clinicId: clinic.id } })).toBe(before);
    expect(await db.pet.count({ where: { name: "Fantasma" } })).toBe(0);
  });

  it("multi-tenant: rechaza un dueño de otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await expect(
      registerPetWithHealth(db, { clinicId: a.clinic.id, today: TODAY, input: parse({ owner: { mode: "existing", ownerId: b.owner.id }, pet, health: [] }) }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(await db.pet.count({ where: { clinicId: a.clinic.id } })).toBe(1); // solo la del seed
  });

  it("rechaza email duplicado, fechas futuras y vacunas repetidas", async () => {
    const { clinic, vaccine } = await seedClinic(db);
    await db.owner.create({ data: { clinicId: clinic.id, firstName: "X", lastName: "Y", email: "dup@test.vet" } });
    const run = (raw: unknown) => registerPetWithHealth(db, { clinicId: clinic.id, today: TODAY, input: parse(raw) });
    await expect(run({ owner: { ...newOwner, email: "dup@test.vet" }, pet, health: [] })).rejects.toThrow(/email/);
    await expect(run({ owner: newOwner, pet: { ...pet, birthDate: "2027-01-01" }, health: [] })).rejects.toThrow(/nacimiento/);
    await expect(run({ owner: newOwner, pet, health: [{ eventTypeId: vaccine.id, date: "2027-01-01" }] })).rejects.toThrow(/futura/);
    await expect(
      run({ owner: newOwner, pet, health: [{ eventTypeId: vaccine.id, date: "2026-12-01" }, { eventTypeId: vaccine.id, date: "2026-12-02" }] }),
    ).rejects.toThrow(/repetida/);
  });
});

describe("esquema del alta", () => {
  it("exige nombre, apellido y teléfono del dueño nuevo, y especie y sexo de la mascota", () => {
    const r = registerPetSchema.safeParse({ owner: { mode: "new", firstName: "", lastName: "", phone: "" }, pet: { name: "", neutered: false }, health: [] });
    expect(r.success).toBe(false);
  });
});

describe("getHealthPlan / searchOwners", () => {
  it("devuelve solo tipos activos con repetición, de la clínica", async () => {
    const { clinic, vaccine } = await seedClinic(db);
    const plan = await getHealthPlan(db, clinic.id);
    expect(plan.map((p) => p.id)).toEqual([vaccine.id]);
  });

  it("busca por nombre, DNI y teléfono sin cruzar clínicas", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await db.owner.update({ where: { id: a.owner.id }, data: { dni: "30111222", phone: "1155550000" } });
    expect((await searchOwners(db, a.clinic.id, "Ana Test")).map((o) => o.id)).toEqual([a.owner.id]);
    expect((await searchOwners(db, a.clinic.id, "30111222")).length).toBe(1);
    expect((await searchOwners(db, a.clinic.id, "5555")).length).toBe(1);
    expect(await searchOwners(db, b.clinic.id, "30111222")).toEqual([]);
    expect(await searchOwners(db, a.clinic.id, "  ")).toEqual([]);
  });

  it("sugiere los últimos dueños de la propia clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    expect((await recentOwners(db, a.clinic.id)).map((o) => o.id)).toEqual([a.owner.id]);
    expect((await recentOwners(db, b.clinic.id)).map((o) => o.id)).toEqual([b.owner.id]);
  });
});

describe("birthDateFromAge", () => {
  it("resta años y meses sin desbordar el mes", () => {
    expect(birthDateFromAge(d("2026-12-03"), 3, 2).toISOString().slice(0, 10)).toBe("2023-10-03");
    expect(birthDateFromAge(d("2026-03-31"), 0, 1).toISOString().slice(0, 10)).toBe("2026-02-28");
    expect(birthDateFromAge(d("2026-12-03"), 0, 0).toISOString().slice(0, 10)).toBe("2026-12-03");
  });
});

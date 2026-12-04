import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { recentPatients } from "./home";
import { createEvent } from "./events";
import { createTestDb, seedClinic } from "./test-utils";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
const d = (s: string) => parseDateInput(s)!;

beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

describe("recentPatients", () => {
  it("deduplica por mascota, ordena por fecha desc y excluye fallecidas", async () => {
    const { clinic, owner, pet, consult } = await seedClinic(db);
    const mk = (name: string, deceased = false) =>
      db.pet.create({ data: { clinicId: clinic.id, name, species: "CAT", sex: "FEMALE", deceased, owners: { create: { ownerId: owner.id, isPrimary: true } } } });
    const luna = await mk("Luna");
    const gone = await mk("Fallecida", true);
    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: d("2026-01-10") });
    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: d("2026-03-01") });
    await createEvent(db, { clinicId: clinic.id, petId: luna.id, eventTypeId: consult.id, date: d("2026-02-01") });
    await createEvent(db, { clinicId: clinic.id, petId: gone.id, eventTypeId: consult.id, date: d("2026-04-01") });

    const res = await recentPatients(db, clinic.id, 6);
    expect(res.map((r) => r.petId)).toEqual([pet.id, luna.id]);
    expect(res[0].eventName).toBe("Consulta general");
  });

  it("filtra por clínica y respeta el límite", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await createEvent(db, { clinicId: a.clinic.id, petId: a.pet.id, eventTypeId: a.consult.id, date: d("2026-01-10") });
    await createEvent(db, { clinicId: b.clinic.id, petId: b.pet.id, eventTypeId: b.consult.id, date: d("2026-01-11") });
    expect((await recentPatients(db, a.clinic.id)).map((r) => r.petId)).toEqual([a.pet.id]);
    expect(await recentPatients(db, a.clinic.id, 0)).toHaveLength(0);
  });
});

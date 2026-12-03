import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createEvent, DomainError } from "./events";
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

describe("createEvent — regla 4.1 (recordatorios automáticos)", () => {
  it("crea un recordatorio PENDING a date + repeatEveryDays cuando el tipo tiene intervalo", async () => {
    const { clinic, pet, vaccine } = await seedClinic(db);
    const res = await createEvent(db, {
      clinicId: clinic.id,
      petId: pet.id,
      eventTypeId: vaccine.id,
      date: d("2026-03-12"),
    });

    expect(res.nextReminder).not.toBeNull();
    expect(res.nextReminder!.status).toBe("PENDING");
    expect(res.nextReminder!.title).toBe("Antirrábica");
    expect(res.nextReminder!.dueDate.toISOString().slice(0, 10)).toBe("2027-03-12");
    expect(res.nextReminder!.sourceEventId).toBe(res.event.id);
    expect(res.nextReminder!.petId).toBe(pet.id);
    expect(res.nextReminder!.eventTypeId).toBe(vaccine.id);
  });

  it("cierra (DONE + resolvedByEventId) el recordatorio PENDING anterior de la misma mascota y tipo", async () => {
    const { clinic, pet, vaccine } = await seedClinic(db);
    const first = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2025-03-10") });
    const second = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2026-03-12") });

    const old = await db.reminder.findUniqueOrThrow({ where: { id: first.nextReminder!.id } });
    expect(old.status).toBe("DONE");
    expect(old.resolvedByEventId).toBe(second.event.id);
    expect(second.closedReminders.map((r) => r.id)).toEqual([old.id]);

    const open = await db.reminder.findMany({ where: { petId: pet.id, status: { in: ["PENDING", "NOTIFIED"] } } });
    expect(open).toHaveLength(1);
    expect(open[0].id).toBe(second.nextReminder!.id);
  });

  it("también cierra recordatorios NOTIFIED", async () => {
    const { clinic, pet, vaccine } = await seedClinic(db);
    const first = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2025-03-10") });
    await db.reminder.update({ where: { id: first.nextReminder!.id }, data: { status: "NOTIFIED", notifiedAt: new Date() } });

    const second = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2026-03-12") });
    const old = await db.reminder.findUniqueOrThrow({ where: { id: first.nextReminder!.id } });
    expect(old.status).toBe("DONE");
    expect(old.resolvedByEventId).toBe(second.event.id);
  });

  it("no toca recordatorios de otro tipo, de otra mascota ni ya cancelados", async () => {
    const { clinic, pet, vaccine, consult, owner } = await seedClinic(db);
    const other = await db.pet.create({
      data: { clinicId: clinic.id, name: "Otro", species: "CAT", sex: "FEMALE", owners: { create: { ownerId: owner.id } } },
    });
    const otherPet = await createEvent(db, { clinicId: clinic.id, petId: other.id, eventTypeId: vaccine.id, date: d("2025-03-10") });
    const cancelled = await db.reminder.create({
      data: { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, title: "x", dueDate: d("2026-01-01"), status: "CANCELLED" },
    });
    const manual = await db.reminder.create({
      data: { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, title: "Control", dueDate: d("2026-05-01") },
    });

    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2026-03-12") });

    expect((await db.reminder.findUniqueOrThrow({ where: { id: otherPet.nextReminder!.id } })).status).toBe("PENDING");
    expect((await db.reminder.findUniqueOrThrow({ where: { id: cancelled.id } })).status).toBe("CANCELLED");
    expect((await db.reminder.findUniqueOrThrow({ where: { id: manual.id } })).status).toBe("PENDING");
  });

  it("no crea recordatorio si el tipo no tiene repeatEveryDays", async () => {
    const { clinic, pet, consult } = await seedClinic(db);
    const res = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: d("2026-03-12") });

    expect(res.nextReminder).toBeNull();
    expect(await db.reminder.count({ where: { petId: pet.id } })).toBe(0);
  });

  it("crea un WeightRecord con la misma fecha si viene weightKg", async () => {
    const { clinic, pet, consult } = await seedClinic(db);
    const res = await createEvent(db, {
      clinicId: clinic.id,
      petId: pet.id,
      eventTypeId: consult.id,
      date: d("2026-03-12"),
      weightKg: 12.4,
    });

    expect(res.weightRecord).not.toBeNull();
    const records = await db.weightRecord.findMany({ where: { petId: pet.id } });
    expect(records).toHaveLength(1);
    expect(records[0].weightKg).toBe(12.4);
    expect(records[0].date.toISOString()).toBe(d("2026-03-12").toISOString());
    expect(res.event.weightKg).toBe(12.4);
  });

  it("no crea WeightRecord si no viene peso", async () => {
    const { clinic, pet, consult } = await seedClinic(db);
    const res = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: d("2026-03-12") });
    expect(res.weightRecord).toBeNull();
    expect(await db.weightRecord.count({ where: { petId: pet.id } })).toBe(0);
  });

  it("es transaccional: si falla, no queda evento ni recordatorio ni peso", async () => {
    const { clinic, pet, vaccine } = await seedClinic(db);
    // fuerza un fallo dentro de la transacción: NaN no es un Float válido para Prisma
    await expect(
      createEvent(db, {
        clinicId: clinic.id,
        petId: pet.id,
        eventTypeId: vaccine.id,
        date: d("2026-03-12"),
        weightKg: Number.NaN,
      }),
    ).rejects.toBeDefined();

    expect(await db.event.count({ where: { petId: pet.id } })).toBe(0);
    expect(await db.reminder.count({ where: { petId: pet.id } })).toBe(0);
    expect(await db.weightRecord.count({ where: { petId: pet.id } })).toBe(0);
  });

  it("multi-tenant: rechaza mascotas o tipos de otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);

    await expect(
      createEvent(db, { clinicId: a.clinic.id, petId: b.pet.id, eventTypeId: a.vaccine.id, date: d("2026-03-12") }),
    ).rejects.toBeInstanceOf(DomainError);
    await expect(
      createEvent(db, { clinicId: a.clinic.id, petId: a.pet.id, eventTypeId: b.vaccine.id, date: d("2026-03-12") }),
    ).rejects.toBeInstanceOf(DomainError);
    expect(await db.event.count({ where: { clinicId: a.clinic.id } })).toBe(0);
  });
});

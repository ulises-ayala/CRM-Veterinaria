import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  AppointmentConflictError,
  createAppointment,
  listAppointments,
  setAppointmentStatus,
  updateAppointment,
} from "./appointments";
import { DomainError } from "./events";
import { createTestDb, seedClinic } from "./test-utils";
import { dayRange, localToInstant, parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const at = (date: string, time: string) => localToInstant(date, time)!;

async function setup() {
  const base = await seedClinic(db);
  const vet = await db.staffUser.create({ data: { clinicId: base.clinic.id, name: "Dra. Test", email: `v${Date.now()}${Math.random()}@t.vet`, passwordHash: "x", role: "VET" } });
  const vet2 = await db.staffUser.create({ data: { clinicId: base.clinic.id, name: "Dr. Otro", email: `w${Date.now()}${Math.random()}@t.vet`, passwordHash: "x", role: "VET" } });
  return { ...base, vet, vet2 };
}

describe("localToInstant", () => {
  it("interpreta la hora en la zona de la clínica (UTC-3)", () => {
    expect(at("2026-12-03", "10:30").toISOString()).toBe("2026-12-03T13:30:00.000Z");
    expect(at("2026-12-03", "23:30").toISOString()).toBe("2026-12-04T02:30:00.000Z");
  });
  it("rechaza valores inválidos", () => {
    expect(localToInstant("2026-13-01", "10:00")).toBeNull();
    expect(localToInstant("2026-12-03", "25:00")).toBeNull();
  });
});

describe("createAppointment", () => {
  it("crea un turno válido", async () => {
    const { clinic, pet, vet } = await setup();
    const a = await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:00"), durationMin: 30, reason: "Control", staffUserId: vet.id });
    expect(a.status).toBe("SCHEDULED");
    expect(a.durationMin).toBe(30);
  });

  it("avisa si se pisa con otro turno del mismo profesional", async () => {
    const { clinic, pet, vet } = await setup();
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:00"), durationMin: 30, reason: "A", staffUserId: vet.id });
    const err = await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:15"), durationMin: 30, reason: "B", staffUserId: vet.id }).catch((e) => e);
    expect(err).toBeInstanceOf(AppointmentConflictError);
    expect(err).toBeInstanceOf(DomainError);
    expect(err.code).toBe("CONFLICT");
    expect(err.conflicts[0].petName).toBe("Firulais");
  });

  it("turnos contiguos no se pisan, y otro profesional o sin profesional no genera conflicto", async () => {
    const { clinic, pet, vet, vet2 } = await setup();
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:00"), durationMin: 30, reason: "A", staffUserId: vet.id });
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:30"), durationMin: 30, reason: "contiguo", staffUserId: vet.id });
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:10"), durationMin: 30, reason: "otro vet", staffUserId: vet2.id });
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:10"), durationMin: 30, reason: "sin vet" });
  });

  it("los turnos cancelados liberan el horario y allowOverlap permite agendar igual", async () => {
    const { clinic, pet, vet } = await setup();
    const first = await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:00"), durationMin: 60, reason: "A", staffUserId: vet.id });
    await setAppointmentStatus(db, clinic.id, first.id, "CANCELLED");
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:30"), durationMin: 30, reason: "B", staffUserId: vet.id });
    // reactivar el cancelado ahora pisa a B
    await expect(setAppointmentStatus(db, clinic.id, first.id, "CONFIRMED")).rejects.toBeInstanceOf(AppointmentConflictError);
    await expect(
      createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:45"), durationMin: 30, reason: "C", staffUserId: vet.id }),
    ).rejects.toBeInstanceOf(AppointmentConflictError);
    const forced = await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:45"), durationMin: 30, reason: "C", staffUserId: vet.id, allowOverlap: true });
    expect(forced.id).toBeTruthy();
  });

  it("al editar no choca consigo mismo", async () => {
    const { clinic, pet, vet } = await setup();
    const a = await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:00"), durationMin: 30, reason: "A", staffUserId: vet.id });
    const upd = await updateAppointment(db, a.id, { clinicId: clinic.id, petId: pet.id, startsAt: at("2026-12-10", "10:15"), durationMin: 30, reason: "A editado", staffUserId: vet.id });
    expect(upd.reason).toBe("A editado");
  });

  it("valida duración, motivo, mascota y multi-tenant", async () => {
    const a = await setup();
    const b = await setup();
    const base = { clinicId: a.clinic.id, petId: a.pet.id, startsAt: at("2026-12-11", "09:00"), durationMin: 30, reason: "ok" };
    await expect(createAppointment(db, { ...base, durationMin: 0 })).rejects.toThrow(DomainError);
    await expect(createAppointment(db, { ...base, reason: "  " })).rejects.toThrow(DomainError);
    await expect(createAppointment(db, { ...base, startsAt: new Date("nope") })).rejects.toThrow(DomainError);
    await expect(createAppointment(db, { ...base, petId: b.pet.id })).rejects.toThrow("La mascota no existe");
    await expect(createAppointment(db, { ...base, staffUserId: b.vet.id })).rejects.toThrow("El profesional no existe");
    await db.pet.update({ where: { id: a.pet.id }, data: { deceased: true } });
    await expect(createAppointment(db, base)).rejects.toThrow("recuerdo");
  });
});

describe("listAppointments", () => {
  it("devuelve solo los turnos del rango y de la clínica, en orden", async () => {
    const a = await setup();
    const b = await setup();
    const day = parseDateInput("2026-12-14")!;
    const { start, end } = dayRange(day);
    await createAppointment(db, { clinicId: a.clinic.id, petId: a.pet.id, startsAt: at("2026-12-14", "16:00"), durationMin: 30, reason: "tarde" });
    await createAppointment(db, { clinicId: a.clinic.id, petId: a.pet.id, startsAt: at("2026-12-14", "09:00"), durationMin: 30, reason: "mañana" });
    await createAppointment(db, { clinicId: a.clinic.id, petId: a.pet.id, startsAt: at("2026-12-15", "09:00"), durationMin: 30, reason: "otro día" });
    await createAppointment(db, { clinicId: b.clinic.id, petId: b.pet.id, startsAt: at("2026-12-14", "10:00"), durationMin: 30, reason: "otra clínica" });
    const list = await listAppointments(db, a.clinic.id, start, end);
    expect(list.map((x) => x.reason)).toEqual(["mañana", "tarde"]);
  });
});

describe("respuesta del dueño y tipo de servicio", () => {
  it("al mover el turno se borra la confirmación del dueño; si solo cambia el motivo, se conserva", async () => {
    const { clinic, pet } = await setup();
    const st = await db.serviceType.create({ data: { clinicId: clinic.id, name: "Consulta", area: "CONSULT" } });
    const base = { clinicId: clinic.id, petId: pet.id, durationMin: 30, reason: "Control", serviceTypeId: st.id };
    const a = await createAppointment(db, { ...base, startsAt: at("2026-12-10", "10:00") });
    expect(a.serviceTypeId).toBe(st.id);
    await db.appointment.update({ where: { id: a.id }, data: { ownerResponse: "CONFIRMED", ownerRespondedAt: new Date() } });

    await updateAppointment(db, a.id, { ...base, reason: "Control de peso", startsAt: at("2026-12-10", "10:00") });
    expect((await db.appointment.findUniqueOrThrow({ where: { id: a.id } })).ownerResponse).toBe("CONFIRMED");

    const moved = await updateAppointment(db, a.id, { ...base, startsAt: at("2026-12-10", "11:00") });
    expect(moved.ownerResponse).toBeNull();
    expect(moved.ownerRespondedAt).toBeNull();
  });

  it("el conflicto sigue siendo por profesional: dos profesionales pueden atender a la misma hora", async () => {
    const { clinic, pet, vet, vet2 } = await setup();
    const base = { clinicId: clinic.id, petId: pet.id, durationMin: 30, reason: "Control", startsAt: at("2026-12-11", "10:00") };
    await createAppointment(db, { ...base, staffUserId: vet.id });
    await expect(createAppointment(db, { ...base, staffUserId: vet.id })).rejects.toBeInstanceOf(AppointmentConflictError);
    await expect(createAppointment(db, { ...base, staffUserId: vet2.id })).resolves.toBeTruthy();
  });
});

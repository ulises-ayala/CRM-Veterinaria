import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { DomainError, createEvent } from "./events";
import { createEventType, deleteEventType, updateEventType } from "./settings";
import { changeStaffRole, createStaff, deleteStaff } from "./staff-users";
import { eventTypeSchema, clinicSchema } from "@/lib/settings-schemas";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const typeInput = (over: Record<string, unknown> = {}) =>
  eventTypeSchema.parse({ name: "Leucemia felina", category: "VACCINE", allSpecies: "on", repeats: "on", repeatEveryDays: "365", active: "on", species: [], ...over });

describe("plan sanitario (EventType)", () => {
  it("crea con intervalo y especies; 'todas' se guarda como null", async () => {
    const { clinic } = await seedClinic(db);
    const t = await createEventType(db, clinic.id, typeInput({ allSpecies: "", species: ["CAT", "DOG"] }));
    expect(t.species).toBe("CAT,DOG");
    expect(t.repeatEveryDays).toBe(365);
    const all = await createEventType(db, clinic.id, typeInput({ name: "Otra" }));
    expect(all.species).toBeNull();
  });

  it("'no se repite' deja repeatEveryDays en null", async () => {
    const { clinic } = await seedClinic(db);
    const t = await createEventType(db, clinic.id, typeInput({ repeats: "", repeatEveryDays: "30" }));
    expect(t.repeatEveryDays).toBeNull();
  });

  it("valida: repetir exige días y hay que elegir especies", () => {
    expect(eventTypeSchema.safeParse({ name: "X1", category: "VACCINE", allSpecies: "on", repeats: "on", species: [] }).success).toBe(false);
    expect(eventTypeSchema.safeParse({ name: "X1", category: "VACCINE", species: [] }).success).toBe(false);
  });

  it("rechaza nombres duplicados y no toca otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await expect(createEventType(db, a.clinic.id, typeInput({ name: "Antirrábica" }))).rejects.toThrow(DomainError);
    await expect(updateEventType(db, b.clinic.id, a.vaccine.id, typeInput())).rejects.toThrow(DomainError);
    await expect(deleteEventType(db, b.clinic.id, a.vaccine.id)).rejects.toThrow(DomainError);
  });

  it("no se elimina si tiene eventos; sí si nunca se usó", async () => {
    const { clinic, pet, vaccine } = await seedClinic(db);
    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: parseDateInput("2026-03-12")! });
    await expect(deleteEventType(db, clinic.id, vaccine.id)).rejects.toThrow(/eventos registrados/);
    const unused = await createEventType(db, clinic.id, typeInput({ name: "Sin uso" }));
    await deleteEventType(db, clinic.id, unused.id);
    expect(await db.eventType.findUnique({ where: { id: unused.id } })).toBeNull();
  });
});

describe("usuarios del staff", () => {
  async function clinicWithAdmin() {
    const { clinic } = await seedClinic(db);
    const admin = await createStaff(db, clinic.id, { name: "Admin", email: `a@${clinic.id}.vet`, role: "ADMIN", password: "demo1234" });
    return { clinic, admin };
  }

  it("guarda la contraseña hasheada y rechaza emails repetidos", async () => {
    const { clinic, admin } = await clinicWithAdmin();
    const row = await db.staffUser.findUnique({ where: { id: admin.id } });
    expect(row!.passwordHash).not.toBe("demo1234");
    await expect(createStaff(db, clinic.id, { name: "Otro", email: row!.email, role: "VET", password: "demo1234" })).rejects.toThrow(DomainError);
  });

  it("no deja sin ADMIN: ni bajar de rol ni eliminar al último", async () => {
    const { clinic, admin } = await clinicWithAdmin();
    const vet = await createStaff(db, clinic.id, { name: "Vet", email: `v@${clinic.id}.vet`, role: "VET", password: "demo1234" });
    await expect(changeStaffRole(db, clinic.id, admin.id, "VET")).rejects.toThrow(/al menos una persona/);
    await expect(deleteStaff(db, clinic.id, vet.id, admin.id)).rejects.toThrow(/al menos una persona/);
  });

  it("no permite eliminarse a sí mismo; con otro ADMIN sí se puede bajar de rol", async () => {
    const { clinic, admin } = await clinicWithAdmin();
    const second = await createStaff(db, clinic.id, { name: "Admin 2", email: `b@${clinic.id}.vet`, role: "ADMIN", password: "demo1234" });
    await expect(deleteStaff(db, clinic.id, admin.id, admin.id)).rejects.toThrow(/propia cuenta/);
    await changeStaffRole(db, clinic.id, admin.id, "VET");
    expect((await db.staffUser.findUnique({ where: { id: admin.id } }))!.role).toBe("VET");
    await deleteStaff(db, clinic.id, second.id, admin.id);
    expect(await db.staffUser.findUnique({ where: { id: admin.id } })).toBeNull();
  });

  it("no opera sobre personal de otra clínica", async () => {
    const a = await clinicWithAdmin();
    const b = await clinicWithAdmin();
    await expect(changeStaffRole(db, b.clinic.id, a.admin.id, "VET")).rejects.toThrow(DomainError);
    await expect(deleteStaff(db, b.clinic.id, b.admin.id, a.admin.id)).rejects.toThrow(DomainError);
  });
});

describe("clinicSchema", () => {
  const base = { name: "Vet", reminderLeadDays: "7", primaryColor: "#4AA3E8" };
  it("normaliza color y vacíos", () => {
    const r = clinicSchema.parse({ ...base, phone: "", logoUrl: "" });
    expect(r.primaryColor).toBe("#4aa3e8");
    expect(r.phone).toBeNull();
    expect(r.logoUrl).toBeNull();
  });
  it("rechaza color, días y logo inválidos", () => {
    expect(clinicSchema.safeParse({ ...base, primaryColor: "azul" }).success).toBe(false);
    expect(clinicSchema.safeParse({ ...base, reminderLeadDays: "0" }).success).toBe(false);
    expect(clinicSchema.safeParse({ ...base, logoUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

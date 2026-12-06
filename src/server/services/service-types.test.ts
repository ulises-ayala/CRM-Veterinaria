import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import {
  createServiceType,
  DEFAULT_SERVICE_TYPES,
  deleteServiceType,
  ensureDefaultServiceTypes,
  listServiceTypes,
  moveServiceType,
  updateServiceType,
} from "./service-types";
import { updateAgendaSettings } from "./settings";
import { createAppointment } from "./appointments";
import { DomainError } from "./events";
import { createTestDb, seedClinic } from "./test-utils";
import { DEFAULT_BUSINESS_HOURS, parseBusinessHours } from "@/lib/business-hours";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});

const input = (over: Partial<Parameters<typeof createServiceType>[2]> = {}) => ({
  name: "Baño medicado",
  area: "BATH" as const,
  defaultDurationMin: 45,
  color: "info" as const,
  productId: null,
  active: true,
  ...over,
});

describe("tipos de servicio", () => {
  it("crea, ordena al final y no permite nombres repetidos en la clínica", async () => {
    const { clinic } = await seedClinic(db);
    const a = await createServiceType(db, clinic.id, input({ name: "A" }));
    const b = await createServiceType(db, clinic.id, input({ name: "B" }));
    expect(b.sortOrder).toBe(a.sortOrder + 1);
    await expect(createServiceType(db, clinic.id, input({ name: "A" }))).rejects.toBeInstanceOf(DomainError);
    // el mismo nombre en otra clínica sí se puede
    const other = await seedClinic(db);
    await expect(createServiceType(db, other.clinic.id, input({ name: "A" }))).resolves.toBeTruthy();
  });

  it("mueve arriba y abajo y no se sale de los extremos", async () => {
    const { clinic } = await seedClinic(db);
    const [a, b, c] = [await createServiceType(db, clinic.id, input({ name: "A" })), await createServiceType(db, clinic.id, input({ name: "B" })), await createServiceType(db, clinic.id, input({ name: "C" }))];
    await moveServiceType(db, clinic.id, c.id, "up");
    expect((await listServiceTypes(db, clinic.id)).map((t) => t.name)).toEqual(["A", "C", "B"]);
    await moveServiceType(db, clinic.id, a.id, "up"); // ya es el primero
    await moveServiceType(db, clinic.id, b.id, "down"); // ya es el último
    expect((await listServiceTypes(db, clinic.id)).map((t) => t.name)).toEqual(["A", "C", "B"]);
  });

  it("solo vincula servicios del catálogo de la misma clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const service = await db.product.create({ data: { clinicId: a.clinic.id, kind: "SERVICE", code: "S1", name: "Baño", priceCents: 10000 } });
    const product = await db.product.create({ data: { clinicId: a.clinic.id, kind: "PRODUCT", code: "P1", name: "Shampoo", priceCents: 5000 } });
    await expect(createServiceType(db, a.clinic.id, input({ productId: service.id }))).resolves.toBeTruthy();
    await expect(createServiceType(db, a.clinic.id, input({ name: "X", productId: product.id }))).rejects.toBeInstanceOf(DomainError);
    await expect(createServiceType(db, b.clinic.id, input({ productId: service.id }))).rejects.toBeInstanceOf(DomainError);
  });

  it("no edita ni mueve ni borra tipos de otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const t = await createServiceType(db, a.clinic.id, input());
    await expect(updateServiceType(db, b.clinic.id, t.id, input({ name: "Hack" }))).rejects.toBeInstanceOf(DomainError);
    await expect(moveServiceType(db, b.clinic.id, t.id, "up")).rejects.toBeInstanceOf(DomainError);
    await expect(deleteServiceType(db, b.clinic.id, t.id)).rejects.toBeInstanceOf(DomainError);
    expect((await db.serviceType.findUniqueOrThrow({ where: { id: t.id } })).name).toBe("Baño medicado");
  });

  it("si ya se usó en un turno no se puede borrar, solo desactivar", async () => {
    const { clinic, pet } = await seedClinic(db);
    const t = await createServiceType(db, clinic.id, input());
    await createAppointment(db, { clinicId: clinic.id, petId: pet.id, startsAt: new Date(Date.now() + 86_400_000), durationMin: 30, reason: "Baño", serviceTypeId: t.id });
    await expect(deleteServiceType(db, clinic.id, t.id)).rejects.toBeInstanceOf(DomainError);
    const off = await updateServiceType(db, clinic.id, t.id, input({ active: false }));
    expect(off.active).toBe(false);
    expect((await listServiceTypes(db, clinic.id, { onlyActive: true })).map((x) => x.id)).not.toContain(t.id);
    const unused = await createServiceType(db, clinic.id, input({ name: "Sin uso" }));
    await deleteServiceType(db, clinic.id, unused.id);
    expect(await db.serviceType.findUnique({ where: { id: unused.id } })).toBeNull();
  });

  it("los tipos por defecto son idempotentes", async () => {
    const { clinic } = await seedClinic(db);
    expect(await ensureDefaultServiceTypes(db, clinic.id)).toBe(DEFAULT_SERVICE_TYPES.length);
    expect(await ensureDefaultServiceTypes(db, clinic.id)).toBe(0);
    expect(await db.serviceType.count({ where: { clinicId: clinic.id } })).toBe(DEFAULT_SERVICE_TYPES.length);
  });
});

describe("turnos con tipo de servicio", () => {
  it("un turno no puede usar un tipo de servicio de otra clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const foreign = await createServiceType(db, b.clinic.id, input());
    await expect(createAppointment(db, { clinicId: a.clinic.id, petId: a.pet.id, startsAt: new Date(Date.now() + 86_400_000), durationMin: 30, reason: "X", serviceTypeId: foreign.id })).rejects.toBeInstanceOf(DomainError);
  });
});

describe("configuración de la agenda", () => {
  it("guarda el horario y la anticipación, y se lee de vuelta", async () => {
    const { clinic } = await seedClinic(db);
    const hours = DEFAULT_BUSINESS_HOURS.map((d, i) => (i === 0 ? { open: "10:00", close: "12:00" } : d));
    await updateAgendaSettings(db, clinic.id, { noticeLeadHours: 48, hours });
    const c = await db.clinic.findUniqueOrThrow({ where: { id: clinic.id } });
    expect(c.noticeLeadHours).toBe(48);
    expect(parseBusinessHours(c.businessHours)[0]).toEqual({ open: "10:00", close: "12:00" });
  });
});

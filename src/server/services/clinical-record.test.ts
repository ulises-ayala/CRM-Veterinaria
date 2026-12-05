import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createTestDb, seedClinic } from "./test-utils";
import { createEvent, updateEventDetails } from "./events";
import { getCertificateRows, getClinicalSheet, getPetDocumentBase } from "./documents";
import { createOwner, createSegment, deleteSegment, listOwners, listSegments, updateOwner } from "./owners";
import { listPets } from "./pets";
import { parsePetFilters } from "@/lib/pet-search";
import { parseDateInput } from "@/lib/dates";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(async () => {
  await db.$disconnect();
});
const d = (s: string) => parseDateInput(s)!;
const ownerInput = (over: Record<string, string | null> = {}) => ({
  firstName: "Luz", lastName: "Prueba", dni: null, email: null, phone: null, address: null, notes: null,
  referredByName: null, referredByClinic: null, referredByPhone: null, referredByEmail: null, ...over,
});

describe("documentos imprimibles", () => {
  it("certificado de vacunación: solo vacunas, con lote y próxima dosis", async () => {
    const { clinic, pet, vaccine, consult } = await seedClinic(db);
    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2026-03-12"), batch: "L-77" });
    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: d("2026-04-01") });
    const rows = await getCertificateRows(db, { clinicId: clinic.id }, pet.id, "VACCINE");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "Antirrábica", batch: "L-77" });
    expect(rows[0].nextDue?.toISOString().slice(0, 10)).toBe("2027-03-12");
    expect(await getCertificateRows(db, { clinicId: clinic.id }, pet.id, "DEWORMING")).toEqual([]);
  });

  it("staff de otra clínica no accede; el dueño solo a mascotas vinculadas", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    await expect(getPetDocumentBase(db, { clinicId: b.clinic.id }, a.pet.id)).rejects.toThrow(/no existe/);
    await expect(getClinicalSheet(db, b.clinic.id, a.pet.id)).rejects.toThrow(/no existe/);
    // dueño vinculado: ok
    await expect(getCertificateRows(db, { clinicId: a.clinic.id, ownerId: a.owner.id }, a.pet.id, "VACCINE")).resolves.toEqual([]);
    // otro dueño de la MISMA clínica sin vínculo: no
    const stranger = await db.owner.create({ data: { clinicId: a.clinic.id, firstName: "Otro", lastName: "Ajeno" } });
    await expect(getCertificateRows(db, { clinicId: a.clinic.id, ownerId: stranger.id }, a.pet.id, "VACCINE")).rejects.toThrow(/no existe/);
    // dueño de otra clínica: no
    await expect(getCertificateRows(db, { clinicId: a.clinic.id, ownerId: b.owner.id }, a.pet.id, "VACCINE")).rejects.toThrow(/no existe/);
  });

  it("ficha clínica: historia completa con adjuntos y recordatorios abiertos", async () => {
    const { clinic, pet, vaccine, consult } = await seedClinic(db);
    const e1 = await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: consult.id, date: d("2026-01-10"), notes: "otitis" });
    await createEvent(db, { clinicId: clinic.id, petId: pet.id, eventTypeId: vaccine.id, date: d("2026-02-10") });
    await db.eventAttachment.create({ data: { clinicId: clinic.id, eventId: e1.event.id, petId: pet.id, kind: "DOCUMENT", fileName: "lab.pdf", mimeType: "application/pdf", sizeBytes: 1, storageKey: "k" } });
    const sheet = await getClinicalSheet(db, clinic.id, pet.id);
    expect(sheet.events.map((e) => e.eventType.name)).toEqual(["Antirrábica", "Consulta general"]);
    expect(sheet.events[1].attachments[0].fileName).toBe("lab.pdf");
    expect(sheet.reminders).toHaveLength(1);
  });
});

describe("editar una atención", () => {
  it("cambia notas y lote, y respeta la clínica", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const { event } = await createEvent(db, { clinicId: a.clinic.id, petId: a.pet.id, eventTypeId: a.consult.id, date: d("2026-01-10"), notes: "viejo" });
    const up = await updateEventDetails(db, a.clinic.id, event.id, { notes: "nuevo", batch: null });
    expect(up.notes).toBe("nuevo");
    await expect(updateEventDetails(db, b.clinic.id, event.id, { notes: "x", batch: null })).rejects.toThrow(/no existe/);
  });
});

describe("segmentos y derivación de clientes", () => {
  it("crea, asigna a un dueño y filtra la lista por segmento", async () => {
    const { clinic } = await seedClinic(db);
    const vip = await createSegment(db, clinic.id, "  VIP ", "#16a34a");
    await createSegment(db, clinic.id, "Criadero", "#d97706");
    const luz = await createOwner(db, clinic.id, ownerInput({ referredByName: "Dr. Gómez", referredByClinic: "Vet del Sur" }), [vip.id]);
    await createOwner(db, clinic.id, ownerInput({ firstName: "Sin", lastName: "Segmento" }));
    const only = await listOwners(db, clinic.id, undefined, vip.id);
    expect(only.map((o) => o.id)).toEqual([luz.id]);
    expect(only[0].segments.map((s) => s.segment.name)).toEqual(["VIP"]);
    expect(only[0].referredByClinic).toBe("Vet del Sur");
    expect((await listSegments(db, clinic.id)).find((s) => s.name === "VIP")?.owners).toBe(1);
  });

  it("nombre repetido (sin importar mayúsculas), color fuera de paleta y nombre corto se rechazan", async () => {
    const { clinic } = await seedClinic(db);
    await createSegment(db, clinic.id, "VIP", "#16a34a");
    await expect(createSegment(db, clinic.id, "vip", "#16a34a")).rejects.toThrow(/Ya existe/);
    await expect(createSegment(db, clinic.id, "Otro", "#123456")).rejects.toThrow(/color/);
    await expect(createSegment(db, clinic.id, "a", "#16a34a")).rejects.toThrow(/entre 2 y 30/);
  });

  it("no se pueden asignar segmentos de otra clínica; editar reemplaza los segmentos", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const foreign = await createSegment(db, b.clinic.id, "Ajeno", "#16a34a");
    await expect(createOwner(db, a.clinic.id, ownerInput(), [foreign.id])).rejects.toThrow(/segmentos no existe/);
    const s1 = await createSegment(db, a.clinic.id, "Uno", "#16a34a");
    const s2 = await createSegment(db, a.clinic.id, "Dos", "#d97706");
    const o = await createOwner(db, a.clinic.id, ownerInput(), [s1.id]);
    await updateOwner(db, a.clinic.id, o.id, ownerInput(), [s2.id]);
    expect((await db.ownerSegment.findMany({ where: { ownerId: o.id } })).map((x) => x.segmentId)).toEqual([s2.id]);
    await updateOwner(db, a.clinic.id, o.id, ownerInput()); // undefined: no toca
    expect(await db.ownerSegment.count({ where: { ownerId: o.id } })).toBe(1);
    await expect(deleteSegment(db, b.clinic.id, s1.id)).rejects.toThrow(/no existe/);
    await deleteSegment(db, a.clinic.id, s2.id);
    expect(await db.ownerSegment.count({ where: { ownerId: o.id } })).toBe(0);
  });
});

describe("búsqueda avanzada de pacientes", () => {
  it("combina especie, castrado, adoptado, edad y datos del dueño", async () => {
    const { clinic } = await seedClinic(db);
    const dueno = await db.owner.create({ data: { clinicId: clinic.id, firstName: "Marta", lastName: "Quiroga", address: "Belgrano 123", phone: "351-4445566" } });
    const mk = (name: string, over: Record<string, unknown>) =>
      db.pet.create({ data: { clinicId: clinic.id, name, species: "CAT", sex: "FEMALE", owners: { create: { ownerId: dueno.id, isPrimary: true } }, ...over } });
    await mk("Mora", { neutered: true, adopted: true, birthDate: d("2022-01-10"), color: "Negro", microchip: "98100" });
    await mk("Nube", { neutered: false, adopted: false, birthDate: d("2015-06-01"), color: "Blanco" });
    await mk("Sin edad", {});
    const today = d("2026-12-04");
    const find = async (sp: Record<string, string>) => (await listPets(db, clinic.id, { filters: parsePetFilters(sp), today })).map((p) => p.name).sort();

    expect(await find({ adoptado: "1" })).toEqual(["Mora"]);
    expect(await find({ castrado: "0", species: "CAT", color: "blanc" })).toEqual(["Nube"]);
    expect(await find({ edadMin: "3", edadMax: "5" })).toEqual(["Mora"]); // 4 años
    expect(await find({ edadMin: "10" })).toEqual(["Nube"]); // sin fecha de nacimiento no entra
    expect(await find({ chip: "981" })).toEqual(["Mora"]);
    expect(await find({ dueno: "marta quiroga", direccion: "belgrano", telefono: "4445566" })).toHaveLength(3);
    expect(await find({ dueno: "otra persona" })).toEqual([]);
  });

  it("el dueño buscado es de la clínica: no devuelve mascotas de otra", async () => {
    const a = await seedClinic(db);
    const b = await seedClinic(db);
    const hits = await listPets(db, b.clinic.id, { filters: parsePetFilters({ dueno: "Ana" }) });
    expect(hits.every((p) => p.clinicId === b.clinic.id)).toBe(true);
    expect(hits.find((p) => p.id === a.pet.id)).toBeUndefined();
  });
});

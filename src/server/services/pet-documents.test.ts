import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { CONSENT_TEMPLATES, consentSchema, prescriptionSchema } from "@/lib/pet-documents";
import { can } from "@/server/auth/permissions";
import { DomainError } from "./events";
import { createConsent, createPrescription, deletePetDocument, getPetDocument, listPetDocuments } from "./pet-documents";
import { setStaffLicense } from "./staff-users";
import { createTestDb, seedClinic, seedStaff } from "./test-utils";

let db: PrismaClient;
beforeAll(() => {
  db = createTestDb();
});
afterAll(() => db.$disconnect());

async function setup() {
  const base = await seedClinic(db);
  const vet = await seedStaff(db, base.clinic.id, "VET");
  await setStaffLicense(db, base.clinic.id, vet.id, "MP 1234");
  const common = { petId: base.pet.id, date: "2026-06-10", staffUserId: vet.id };
  const rx = prescriptionSchema.parse({ ...common, diagnosis: " Otitis ", notes: "", items: [{ drug: "Uno", quantity: "", directions: "Cada 12 h" }, { drug: "Dos", quantity: "1 caja", directions: "Cada 24 h" }] });
  const consent = consentSchema.parse({ ...common, ownerId: base.owner.id, title: CONSENT_TEMPLATES[0].title, body: CONSENT_TEMPLATES[0].body });
  return { ...base, vet, rx, consent };
}

describe("recetas y consentimientos", () => {
  it("la receta copia matrícula y el último peso a esa fecha, y respeta el orden", async () => {
    const { clinic, pet, vet, rx } = await setup();
    for (const [d, weightKg] of [["2026-05-01", 9], ["2026-06-01", 10], ["2026-07-01", 12]] as const) {
      await db.weightRecord.create({ data: { petId: pet.id, weightKg, date: new Date(`${d}T00:00:00Z`) } });
    }
    const { id } = await createPrescription(db, clinic.id, rx);
    // Lo que cambie después no altera lo ya emitido
    await setStaffLicense(db, clinic.id, vet.id, "MP 9999");
    await db.staffUser.delete({ where: { id: vet.id } });
    const { doc } = await getPetDocument(db, clinic.id, id);
    expect(doc).toMatchObject({ kind: "PRESCRIPTION", title: "Uno, Dos", staffName: vet.name, staffLicense: "MP 1234", staffUserId: null, weightKg: 10, diagnosis: "Otitis", body: null });
    expect(doc.items.map((i) => [i.drug, i.quantity])).toEqual([["Uno", null], ["Dos", "1 caja"]]);
  });

  it("el consentimiento guarda quién autoriza, o queda para completar a mano", async () => {
    const { clinic, owner, consent } = await setup();
    await db.owner.update({ where: { id: owner.id }, data: { dni: "30111222" } });
    expect(await createConsent(db, clinic.id, consent)).toMatchObject({ ownerName: "Ana Test", ownerDni: "30111222" });
    expect(await createConsent(db, clinic.id, { ...consent, ownerId: null })).toMatchObject({ ownerName: null, ownerDni: null });
  });

  it("no cruza clínicas ni acepta profesionales o responsables ajenos", async () => {
    const a = await setup();
    const b = await setup();
    const reception = await seedStaff(db, a.clinic.id, "RECEPTION");
    const { id } = await createPrescription(db, a.clinic.id, a.rx);
    for (const attempt of [
      () => createPrescription(db, b.clinic.id, a.rx),
      () => createPrescription(db, a.clinic.id, { ...a.rx, petId: b.pet.id }),
      () => createPrescription(db, a.clinic.id, { ...a.rx, staffUserId: b.vet.id }),
      () => createPrescription(db, a.clinic.id, { ...a.rx, staffUserId: reception.id }),
      () => createConsent(db, a.clinic.id, { ...a.consent, ownerId: b.owner.id }),
      () => getPetDocument(db, b.clinic.id, id),
      () => deletePetDocument(db, b.clinic.id, id),
      () => setStaffLicense(db, b.clinic.id, a.vet.id, "X"),
    ]) await expect(attempt()).rejects.toBeInstanceOf(DomainError);
    expect(await listPetDocuments(db, b.clinic.id, a.pet.id)).toEqual([]);
    expect(await listPetDocuments(db, a.clinic.id, a.pet.id)).toHaveLength(1);
    await deletePetDocument(db, a.clinic.id, id);
    expect(await listPetDocuments(db, a.clinic.id, a.pet.id)).toEqual([]);
  });

  it("valida la receta y solo la emiten administración y veterinarios", async () => {
    const { rx } = await setup();
    const raw = { petId: rx.petId, date: "2026-06-10", staffUserId: rx.staffUserId, diagnosis: "", notes: "" };
    expect(prescriptionSchema.safeParse({ ...raw, items: [] }).success).toBe(false);
    expect(prescriptionSchema.safeParse({ ...raw, items: [{ drug: "X", quantity: "", directions: " " }] }).success).toBe(false);
    expect(["ADMIN", "VET", "RECEPTION"].map((r) => can(r, "prescribe"))).toEqual([true, true, false]);
  });
});

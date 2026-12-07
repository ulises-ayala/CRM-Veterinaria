import { PrismaClient } from "@prisma/client";

/** URL de la base de tests (Postgres local, recreada por vitest.global-setup.mts en cada corrida). */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@localhost:5433/huella_test";

/** Cliente contra la base de tests. */
export function createTestDb() {
  return new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
}

let counter = 0;

export async function seedClinic(db: PrismaClient) {
  const n = ++counter;
  const clinic = await db.clinic.create({ data: { name: `Clínica ${n}`, slug: `clinica-${n}-${Date.now()}` } });
  const owner = await db.owner.create({ data: { clinicId: clinic.id, firstName: "Ana", lastName: "Test" } });
  const pet = await db.pet.create({
    data: {
      clinicId: clinic.id,
      name: "Firulais",
      species: "DOG",
      sex: "MALE",
      owners: { create: { ownerId: owner.id, isPrimary: true } },
    },
  });
  const vaccine = await db.eventType.create({
    data: { clinicId: clinic.id, name: "Antirrábica", category: "VACCINE", repeatEveryDays: 365 },
  });
  const consult = await db.eventType.create({
    data: { clinicId: clinic.id, name: "Consulta general", category: "CONSULT", repeatEveryDays: null },
  });
  return { clinic, owner, pet, vaccine, consult };
}

let staffCounter = 0;

/** Staff de prueba en una clínica. */
export async function seedStaff(db: PrismaClient, clinicId: string, role = "ADMIN") {
  const n = ++staffCounter;
  return db.staffUser.create({ data: { clinicId, name: `Staff ${n}`, email: `staff${n}-${Date.now()}@test.vet`, passwordHash: "x", role } });
}

// ───────────────────────── Fixture de estadísticas ─────────────────────────

/** "Hoy" fijo de los tests de estadísticas (así no dependen de la hora a la que corren). */
export const STATS_TODAY = new Date(Date.UTC(2026, 5, 15, 12));
const TZ = "America/Argentina/Buenos_Aires";
const noon = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
};
const instant = (ymd: string, hh = 11) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh + 3)); // Buenos Aires = UTC-3
};

/**
 * Clínica con datos repartidos en abril–junio de 2026 (hoy = 15/06/2026) para probar indicadores, reportes y cubo:
 * 6 dueños, mascotas de varias especies, atenciones, recordatorios vencidos, turnos, ventas (algunas a cuenta) y un rubro.
 */
export async function seedAnalytics(db: PrismaClient) {
  const { completeSale } = await import("./sales");
  const { createProduct } = await import("./catalog");
  const base = await seedClinic(db);
  const clinicId = base.clinic.id;
  const admin = await db.staffUser.create({ data: { clinicId, name: "Dra. Admin", email: `adm-${Date.now()}-${Math.random()}@t.vet`, passwordHash: "x", role: "ADMIN" } });
  const vet = await db.staffUser.create({ data: { clinicId, name: "Dr. Vet", email: `vet-${Date.now()}-${Math.random()}@t.vet`, passwordHash: "x", role: "VET" } });

  // Ana (de seedClinic): Ramos Mejía, Firulais (perro)
  await db.owner.update({ where: { id: base.owner.id }, data: { locality: "Ramos Mejía", phone: "+54 9 11 5555-0001" } });
  const mkOwner = async (firstName: string, lastName: string, createdAt: string, extra: Record<string, unknown> = {}) =>
    db.owner.create({ data: { clinicId, firstName, lastName, createdAt: instant(createdAt), ...extra } });
  const mkPet = async (ownerId: string, name: string, species: string, extra: Record<string, unknown> = {}) =>
    db.pet.create({ data: { clinicId, name, species, sex: "MALE", owners: { create: { ownerId, isPrimary: true } }, ...extra } });

  const beto = await mkOwner("Beto", "Gómez", "2026-05-05", { phone: "+54 9 11 5555-0002" });
  const misu = await mkPet(beto.id, "Misu", "CAT");
  const carla = await mkOwner("Carla", "Díaz", "2026-06-03", { locality: "Haedo", phone: "+54 9 11 5555-0003" });
  const rex = await mkPet(carla.id, "Rex", "DOG");
  const dora = await mkOwner("Dora", "Luna", "2025-01-01");
  const luna = await mkPet(dora.id, "Luna", "DOG", { deceased: true });
  const eli = await mkOwner("Elías", "Rey", "2025-01-01", { locality: "Morón" });
  const toto = await mkPet(eli.id, "Toto", "RABBIT");
  const viejo = await mkOwner("Viejo", "SinNada", "2025-02-01");
  const nuevo = await mkOwner("Nuevo", "Cliente", "2026-06-01");
  void viejo;
  void nuevo;
  const firulais = base.pet;

  const deworm = await db.eventType.create({ data: { clinicId, name: "Desparasitación interna", category: "DEWORMING", repeatEveryDays: 90 } });
  const checkup = await db.eventType.create({ data: { clinicId, name: "Control", category: "CHECKUP" } });

  const ev = (petId: string, eventTypeId: string, date: string, staffUserId: string | null, notes: string | null = null) =>
    db.event.create({ data: { clinicId, petId, eventTypeId, date: noon(date), staffUserId, notes } });
  await ev(firulais.id, base.consult.id, "2026-06-10", vet.id, "Consulta por picazón. Se indica baño medicado y control en 15 días.");
  await ev(firulais.id, base.vaccine.id, "2026-06-12", vet.id);
  await ev(firulais.id, base.consult.id, "2026-05-20", admin.id);
  await ev(misu.id, base.consult.id, "2025-11-01", vet.id);
  await ev(rex.id, checkup.id, "2026-04-01", null);
  await ev(toto.id, base.consult.id, "2025-01-10", vet.id);
  await ev(luna.id, base.consult.id, "2025-02-10", vet.id);

  const rem = (petId: string, eventTypeId: string | null, title: string, due: string, status = "PENDING") =>
    db.reminder.create({ data: { clinicId, petId, eventTypeId, title, dueDate: noon(due), status } });
  await rem(firulais.id, base.vaccine.id, "Antirrábica", "2026-05-01");
  await rem(misu.id, deworm.id, "Desparasitación interna", "2026-03-01", "NOTIFIED");
  await rem(rex.id, checkup.id, "Control", "2026-06-01");
  await rem(rex.id, null, "Revisar la herida", "2026-06-10");
  await rem(luna.id, base.vaccine.id, "Antirrábica", "2026-01-01"); // mascota fallecida: no cuenta
  await rem(firulais.id, deworm.id, "Desparasitación interna", "2026-07-01"); // todavía no venció
  await rem(rex.id, base.vaccine.id, "Antirrábica", "2026-02-01", "CANCELLED"); // cancelado: no cuenta

  const appt = (petId: string, ymd: string, hh: number, status: string, staffUserId: string | null = vet.id) =>
    db.appointment.create({ data: { clinicId, petId, startsAt: instant(ymd, hh), reason: "Control", status, staffUserId } });
  await appt(firulais.id, "2026-06-03", 10, "DONE");
  await appt(rex.id, "2026-06-04", 11, "DONE");
  await appt(misu.id, "2026-06-05", 12, "NO_SHOW");
  await appt(firulais.id, "2026-06-08", 9, "CANCELLED");
  await appt(firulais.id, "2026-05-08", 9, "DONE"); // período anterior
  await appt(toto.id, "2026-05-01", 9, "CANCELLED"); // un turno cancelado no cuenta como actividad

  const cat = await db.productCategory.create({ data: { clinicId, name: "Alimentos" } });
  const food = await createProduct(db, { clinicId, kind: "PRODUCT", name: "Alimento 3 kg", code: "ALI3", priceCents: 20_000_00, costCents: 12_000_00, categoryId: cat.id, paymentCategory: "PETSHOP", initialStockMilli: 50_000 });
  const consultSvc = await createProduct(db, { clinicId, kind: "SERVICE", name: "Consulta", code: "CON", priceCents: 30_000_00, paymentCategory: "CONSULTATION" });
  const sell = (at: string, hh: number, lines: { productId: string; qtyMilli: number }[], payments: { method: string; amountCents: number }[], who: { ownerId?: string | null; petId?: string | null } = {}, sellerId: string = admin.id) =>
    completeSale(db, { clinicId, ...who, sellerId, createdById: sellerId, lines, payments, maxDiscountPct: 100, at: instant(at, hh) });
  // Junio 1–15: 2 ventas (90.000)
  await sell("2026-06-05", 11, [{ productId: food.id, qtyMilli: 2000 }, { productId: consultSvc.id, qtyMilli: 1000 }], [{ method: "CASH", amountCents: 30_000_00 }, { method: "DEBIT", amountCents: 40_000_00 }], { ownerId: base.owner.id, petId: firulais.id });
  await sell("2026-06-08", 15, [{ productId: food.id, qtyMilli: 1000 }], [{ method: "CASH", amountCents: 20_000_00 }], {}, vet.id);
  // Período anterior (1–15 de mayo): 1 venta (30.000)
  await sell("2026-05-10", 10, [{ productId: consultSvc.id, qtyMilli: 1000 }], [{ method: "TRANSFER", amountCents: 30_000_00 }], { ownerId: carla.id, petId: rex.id });
  // A cuenta: Ana (18 días) y Beto (106 días)
  await sell("2026-05-28", 12, [{ productId: food.id, qtyMilli: 1000 }], [{ method: "CASH", amountCents: 5_000_00 }], { ownerId: base.owner.id, petId: firulais.id });
  await sell("2026-03-01", 12, [{ productId: consultSvc.id, qtyMilli: 1000 }], [{ method: "CASH", amountCents: 10_000_00 }], { ownerId: beto.id, petId: misu.id });

  return { ...base, admin, vet, beto, misu, carla, rex, dora, luna, eli, toto, deworm, checkup, food, consultSvc, cat, today: STATS_TODAY, tz: TZ };
}

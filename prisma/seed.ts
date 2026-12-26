/* Seed de demo: Veterinaria San Roque. Todas las fechas son relativas a HOY. */
import { PrismaClient, type Owner } from "@prisma/client";
import bcrypt from "bcryptjs";
import { rmSync } from "node:fs";
import path from "node:path";
import { defaultStorageRoot, mirrorDeleteFolder } from "../src/server/file-mirror";
import { addDays, todayDate, zonedInstant } from "../src/lib/dates";
import { reminderMessage } from "../src/lib/messages";
import { applyClinicalDemo } from "./clinical-demo";
import { applyCatalogDemo } from "./catalog-demo";
import { applyCashDemo } from "./cash-demo";
import { applyAgendaDemo } from "./agenda-demo";
import { applyStayDemo } from "./stay-demo";
import { applyStatsDemo } from "./stats-demo";

// Cliente activo: lo fija `seedDemo` (CLI o reinicio diario de la demo en Vercel).
let db: PrismaClient;

// PRNG determinístico para que la demo sea reproducible
let seedState = 20260312;
function rand() {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const jitter = (n: number) => Math.round((rand() * 2 - 1) * n);

// Foto demo por mascota (public/images/pets/<slug>.webp)
const petPhoto = (name: string) => `/images/pets/${name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()}.webp`;

let TODAY = todayDate();
const day = (offset: number) => addDays(TODAY, offset);

async function wipe(slug: string) {
  const clinic = await db.clinic.findUnique({ where: { slug } });
  if (!clinic) return;
  const where = { clinicId: clinic.id };
  await db.eventAttachment.deleteMany({ where });
  const attachmentsDir = path.join(defaultStorageRoot(), "attachments", clinic.id);
  rmSync(attachmentsDir, { recursive: true, force: true });
  await mirrorDeleteFolder(defaultStorageRoot(), attachmentsDir);
  await db.petTransfer.deleteMany({ where });
  await db.clientSegment.deleteMany({ where });
  await db.cashClosure.deleteMany({ where });
  await db.expense.deleteMany({ where });
  await db.stockMovement.deleteMany({ where });
  await db.payment.deleteMany({ where });
  await db.sale.deleteMany({ where });
  await db.purchase.deleteMany({ where });
  await db.product.deleteMany({ where });
  await db.supplier.deleteMany({ where });
  await db.productCategory.deleteMany({ where });
  await db.stay.deleteMany({ where }); // evolución, indicaciones y dosis en cascada (antes de las ventas, mascotas y personal)
  await db.kennel.deleteMany({ where });
  await db.waitingTicket.deleteMany({ where }); // mensajes y lecturas se borran en cascada
  await db.notification.deleteMany({ where });
  await db.reminder.deleteMany({ where });
  await db.appointment.deleteMany({ where }); // sus links de confirmar/cancelar también
  await db.serviceType.deleteMany({ where });
  await db.event.deleteMany({ where });
  await db.eventType.deleteMany({ where });
  await db.ownerLoginToken.deleteMany({ where: { owner: where } });
  await db.owner.deleteMany({ where });
  await db.pet.deleteMany({ where });
  await db.staffUser.deleteMany({ where });
  await db.clinic.delete({ where: { id: clinic.id } });
}

type TypeKey = "RAB" | "SEX" | "TRI" | "INT" | "EXT" | "CON" | "CAS" | "CTL" | "BAN";

const TYPES: { key: TypeKey; name: string; category: string; species: string | null; repeat: number | null; color: string }[] = [
  { key: "RAB", name: "Antirrábica", category: "VACCINE", species: "DOG,CAT", repeat: 365, color: "#c2410c" },
  { key: "SEX", name: "Séxtuple / Quíntuple (perro)", category: "VACCINE", species: "DOG", repeat: 365, color: "#b45309" },
  { key: "TRI", name: "Triple felina", category: "VACCINE", species: "CAT", repeat: 365, color: "#be185d" },
  { key: "INT", name: "Desparasitación interna", category: "DEWORMING", species: null, repeat: 90, color: "#4d7c0f" },
  { key: "EXT", name: "Desparasitación externa (pipeta)", category: "DEWORMING", species: "DOG,CAT", repeat: 30, color: "#0f766e" },
  { key: "CON", name: "Consulta general", category: "CONSULT", species: null, repeat: null, color: "#1d4ed8" },
  { key: "CAS", name: "Castración", category: "SURGERY", species: "DOG,CAT,RABBIT", repeat: null, color: "#7e22ce" },
  { key: "CTL", name: "Control", category: "CHECKUP", species: null, repeat: null, color: "#0369a1" },
  { key: "BAN", name: "Baño y corte", category: "GROOMING", species: "DOG,CAT", repeat: null, color: "#a16207" },
];

type Sc = [TypeKey, number, ("NOTIFIED" | "CANCELLED")?];

interface PetSpec {
  name: string;
  species: string;
  breed: string | null;
  sex: "MALE" | "FEMALE";
  ageMonths: number;
  neutered: boolean;
  color: string;
  kg: number; // peso adulto
  adultMonths: number;
  owners: number[]; // índices; el primero es el principal
  plan: Sc[];
  microchip?: string;
}

const OWNERS = [
  { firstName: "Carolina", lastName: "Benítez", dni: "30456123", email: "dueno@demo.vet", phone: "+54 9 11 5234-8812", address: "Av. Rivadavia 4521, CABA" },
  { firstName: "Martín", lastName: "Giménez", dni: "28991345", email: "martin.gimenez@gmail.com", phone: "+54 9 11 4455-0231", address: "Pasaje Moreno 233, Ramos Mejía" },
  { firstName: "Lucía", lastName: "Fernández", dni: "33210987", email: "lucia.fernandez@hotmail.com", phone: "+54 9 11 6120-7745", address: "Calle 12 Nº 1450, La Plata" },
  { firstName: "Sebastián", lastName: "Rodríguez", dni: "35778120", email: "seba.rodriguez@gmail.com", phone: "+54 9 11 3398-1204", address: "Belgrano 876, San Justo" },
  { firstName: "Valeria", lastName: "Acosta", dni: "31002456", email: "valeria.acosta@gmail.com", phone: "+54 9 11 5877-3302", address: "Mitre 2310, Morón" },
  { firstName: "Federico", lastName: "Sosa", dni: "27345678", email: "fede.sosa@outlook.com", phone: "+54 9 11 4091-6678", address: "San Martín 1180, Haedo" },
  { firstName: "Agustina", lastName: "Peralta", dni: "38123456", email: "agus.peralta@gmail.com", phone: "+54 9 11 6543-2190", address: "Güemes 645, Castelar" },
  { firstName: "Nicolás", lastName: "Herrera", dni: "36540981", email: "nico.herrera@gmail.com", phone: "+54 9 11 2890-4417", address: "Güemes 645, Castelar" },
  { firstName: "Florencia", lastName: "Molina", dni: "29876543", email: "flor.molina@yahoo.com.ar", phone: "+54 9 11 5120-9983", address: "Sarmiento 3050, Ituzaingó" },
  { firstName: "Gonzalo", lastName: "Ibáñez", dni: "34210765", email: "gonzalo.ibanez@gmail.com", phone: "+54 9 11 3764-5521", address: "Alberdi 410, Ciudadela" },
  { firstName: "Camila", lastName: "Ríos", dni: "40112233", email: "cami.rios@gmail.com", phone: "+54 9 11 6789-0045", address: "Italia 1722, Merlo" },
  { firstName: "Ramiro", lastName: "Vega", dni: "32654890", email: "ramiro.vega@gmail.com", phone: "+54 9 11 4402-7716", address: "Av. Gaona 5800, CABA" },
  { firstName: "Julieta", lastName: "Castro", dni: "37456012", email: "juli.castro@gmail.com", phone: "+54 9 11 5566-2109", address: "Lavalle 987, Morón" },
  { firstName: "Matías", lastName: "Domínguez", dni: "30987654", email: "mati.dominguez@hotmail.com", phone: "+54 9 11 3301-8864", address: "Colón 1544, San Justo" },
  { firstName: "Paula", lastName: "Navarro", dni: "39876012", email: "paula.navarro@gmail.com", phone: "+54 9 11 6021-5538", address: "Pueyrredón 702, Ramos Mejía" },
];

const PETS: PetSpec[] = [
  { name: "Luna", species: "DOG", breed: "Golden Retriever", sex: "FEMALE", ageMonths: 50, neutered: true, color: "Dorado", kg: 29, adultMonths: 14, owners: [0], microchip: "941000012345678", plan: [["RAB", 40], ["SEX", 40], ["INT", 5], ["EXT", -3]] },
  { name: "Olivia", species: "CAT", breed: "Europeo común", sex: "FEMALE", ageMonths: 26, neutered: true, color: "Gris atigrado", kg: 4.1, adultMonths: 10, owners: [0], plan: [["RAB", 200], ["TRI", 200], ["INT", 60]] },
  { name: "Kiwi", species: "BIRD", breed: "Canario", sex: "MALE", ageMonths: 14, neutered: false, color: "Amarillo", kg: 0.022, adultMonths: 6, owners: [0], plan: [] },
  { name: "Thor", species: "DOG", breed: "Ovejero Alemán", sex: "MALE", ageMonths: 74, neutered: false, color: "Negro y fuego", kg: 38, adultMonths: 18, owners: [1], plan: [["RAB", -12], ["SEX", -12, "NOTIFIED"], ["INT", -20]] },
  { name: "Nube", species: "CAT", breed: "Persa", sex: "FEMALE", ageMonths: 30, neutered: true, color: "Blanco", kg: 3.8, adultMonths: 10, owners: [1], plan: [["TRI", 3], ["RAB", 3], ["INT", 30]] },
  { name: "Canela", species: "DOG", breed: "Mestiza", sex: "FEMALE", ageMonths: 112, neutered: true, color: "Canela", kg: 17.5, adultMonths: 12, owners: [2], plan: [["RAB", 120], ["SEX", 120], ["INT", -6]] },
  { name: "Bruno", species: "DOG", breed: "Beagle", sex: "MALE", ageMonths: 40, neutered: true, color: "Tricolor", kg: 12.4, adultMonths: 12, owners: [2], plan: [["RAB", 2], ["SEX", 2], ["INT", 45]] },
  { name: "Max", species: "DOG", breed: "Labrador", sex: "MALE", ageMonths: 27, neutered: false, color: "Negro", kg: 32, adultMonths: 14, owners: [3], plan: [["RAB", 90], ["SEX", 90], ["EXT", 6]] },
  { name: "Pipo", species: "RABBIT", breed: "Cabeza de león", sex: "MALE", ageMonths: 18, neutered: true, color: "Marrón", kg: 1.6, adultMonths: 8, owners: [3], plan: [["INT", 15]] },
  { name: "Mora", species: "CAT", breed: "Siamés", sex: "FEMALE", ageMonths: 62, neutered: true, color: "Seal point", kg: 3.9, adultMonths: 10, owners: [4], plan: [["TRI", -2], ["RAB", -2, "NOTIFIED"], ["INT", 20]] },
  { name: "Toby", species: "DOG", breed: "Caniche toy", sex: "MALE", ageMonths: 86, neutered: true, color: "Blanco", kg: 5.2, adultMonths: 9, owners: [5], plan: [["RAB", 4], ["SEX", 4], ["EXT", -9]] },
  { name: "Frida", species: "DOG", breed: "Bulldog francés", sex: "FEMALE", ageMonths: 13, neutered: false, color: "Atigrado", kg: 11, adultMonths: 12, owners: [6, 7], plan: [["RAB", 300], ["SEX", 300, "CANCELLED"], ["INT", 7]] },
  { name: "Dante", species: "CAT", breed: "Mestizo", sex: "MALE", ageMonths: 8, neutered: false, color: "Naranja", kg: 4.4, adultMonths: 10, owners: [6], plan: [["TRI", 12], ["INT", 1]] },
  { name: "Rocco", species: "DOG", breed: "Pitbull", sex: "MALE", ageMonths: 52, neutered: true, color: "Azulado", kg: 27, adultMonths: 14, owners: [7], plan: [["RAB", 180], ["SEX", 180], ["EXT", 25]] },
  { name: "Pelusa", species: "CAT", breed: "Angora", sex: "FEMALE", ageMonths: 135, neutered: true, color: "Blanco", kg: 3.6, adultMonths: 10, owners: [8], plan: [["TRI", 6], ["RAB", 6], ["INT", -30]] },
  { name: "Copito", species: "RABBIT", breed: "Mini lop", sex: "FEMALE", ageMonths: 26, neutered: false, color: "Blanco y gris", kg: 1.9, adultMonths: 8, owners: [8], plan: [["INT", 9]] },
  { name: "Simba", species: "CAT", breed: "Mestizo", sex: "MALE", ageMonths: 38, neutered: true, color: "Naranja", kg: 5.2, adultMonths: 10, owners: [9], plan: [["TRI", 100], ["RAB", 100], ["INT", 14]] },
  { name: "Nala", species: "DOG", breed: "Border Collie", sex: "FEMALE", ageMonths: 29, neutered: true, color: "Blanco y negro", kg: 19, adultMonths: 14, owners: [10], plan: [["RAB", 1], ["SEX", 1], ["INT", 50]] },
  { name: "Tita", species: "RODENT", breed: "Hámster sirio", sex: "FEMALE", ageMonths: 10, neutered: false, color: "Dorado", kg: 0.14, adultMonths: 4, owners: [10], plan: [] },
  { name: "Zeus", species: "DOG", breed: "Rottweiler", sex: "MALE", ageMonths: 66, neutered: false, color: "Negro y fuego", kg: 49, adultMonths: 18, owners: [11], plan: [["RAB", -25], ["SEX", -25], ["EXT", 2]] },
  { name: "Mate", species: "BIRD", breed: "Loro barranquero", sex: "MALE", ageMonths: 70, neutered: false, color: "Verde", kg: 0.12, adultMonths: 8, owners: [11], plan: [] },
  { name: "Lola", species: "DOG", breed: "Cocker Spaniel", sex: "FEMALE", ageMonths: 100, neutered: true, color: "Crema", kg: 13.5, adultMonths: 12, owners: [12], plan: [["RAB", 60], ["SEX", 60], ["INT", 0]] },
  { name: "Mía", species: "CAT", breed: "Mestiza", sex: "FEMALE", ageMonths: 14, neutered: true, color: "Carey", kg: 3.3, adultMonths: 10, owners: [12], plan: [["TRI", 250], ["RAB", 250], ["INT", 8]] },
  { name: "Coco", species: "DOG", breed: "Dachshund", sex: "MALE", ageMonths: 72, neutered: true, color: "Chocolate", kg: 8.6, adultMonths: 10, owners: [13], plan: [["RAB", 21], ["SEX", 21], ["EXT", 5, "NOTIFIED"]] },
  { name: "Chispa", species: "DOG", breed: "Mestiza", sex: "FEMALE", ageMonths: 36, neutered: true, color: "Marrón", kg: 15, adultMonths: 12, owners: [14], plan: [["RAB", 330], ["SEX", 330], ["INT", 10, "CANCELLED"]] },
];

const CONSULT_NOTES = [
  "Control de rutina. Buen estado general, mucosas rosadas.",
  "Consulta por picazón. Se indica baño medicado y control en 15 días.",
  "Vómitos aislados. Se indica dieta blanda por 48 hs.",
  "Revisión dental: sarro leve, se recomienda limpieza.",
  "Control de piel y pelaje, sin hallazgos.",
  "Cojera leve en miembro posterior, se indica reposo.",
  "Control posterior al tratamiento, evolución favorable.",
  "Chequeo general. Se recomienda alimento acorde a la edad.",
];
const BATCHES = ["L2391-A", "L2412-C", "VR-88213", "BT-5521", "L2455-B", "NV-30987"];

function expectedWeight(p: PetSpec, atDate: Date): number | null {
  const ageM = p.ageMonths - (TODAY.getTime() - atDate.getTime()) / (86_400_000 * 30.4);
  if (ageM < 1.5) return null;
  let w: number;
  if (ageM < p.adultMonths) {
    w = p.kg * (0.16 + 0.84 * Math.pow(ageM / p.adultMonths, 0.75));
  } else {
    w = p.kg * (1 + (rand() * 2 - 1) * 0.035);
    if (p.ageMonths > 96) w *= 0.99;
  }
  return p.kg < 1 ? Math.round(w * 1000) / 1000 : Math.round(w * 10) / 10;
}

async function main(): Promise<string> {
  await wipe("san-roque");

  const clinic = await db.clinic.create({
    data: {
      name: "Veterinaria San Roque",
      slug: "san-roque",
      primaryColor: "#4aa8e8",
      phone: "+54 11 4444-2210",
      email: "hola@sanroque.vet",
      address: "Av. San Martín 1234, Ramos Mejía, Buenos Aires",
      reminderLeadDays: 7,
    },
  });
  const clinicId = clinic.id;

  const passwordHash = bcrypt.hashSync("demo1234", 10);
  const [admin, vet, reception] = await Promise.all([
    db.staffUser.create({ data: { clinicId, name: "Dra. Mariana Ledesma", email: "admin@sanroque.vet", passwordHash, role: "ADMIN", license: "MP 0001 (demo)" } }),
    db.staffUser.create({ data: { clinicId, name: "Dr. Tomás Aguirre", email: "vet@sanroque.vet", passwordHash, role: "VET", license: "MP 0002 (demo)" } }),
    db.staffUser.create({ data: { clinicId, name: "Rocío Paz", email: "recepcion@sanroque.vet", passwordHash, role: "RECEPTION" } }),
  ]);
  const vets = [admin.id, vet.id];

  const typeIds = {} as Record<TypeKey, string>;
  for (const t of TYPES) {
    const row = await db.eventType.create({
      data: { clinicId, name: t.name, category: t.category, species: t.species, repeatEveryDays: t.repeat, color: t.color },
    });
    typeIds[t.key] = row.id;
  }

  const owners: Owner[] = [];
  for (const o of OWNERS) owners.push(await db.owner.create({ data: { clinicId, ...o } }));

  const pets = new Map<string, { id: string; spec: PetSpec }>();
  for (const spec of PETS) {
    const birth = addDays(TODAY, -Math.round(spec.ageMonths * 30.44));
    const pet = await db.pet.create({
      data: {
        clinicId,
        name: spec.name,
        species: spec.species,
        breed: spec.breed,
        sex: spec.sex,
        birthDate: birth,
        neutered: spec.neutered,
        color: spec.color,
        photoUrl: petPhoto(spec.name),
        microchip: spec.microchip ?? null,
        owners: { create: spec.owners.map((oi, i) => ({ ownerId: owners[oi].id, isPrimary: i === 0 })) },
      },
    });
    pets.set(spec.name, { id: pet.id, spec });
    const birthMs = birth.getTime();

    // ── Historial sanitario + recordatorios (todo coherente con la regla 4.1)
    for (const [key, dueOffset, forced] of spec.plan) {
      const t = TYPES.find((x) => x.key === key)!;
      const repeat = t.repeat!;
      const cycles = repeat >= 365 ? 2 : 4; // ≈ 2 años de historia
      const dates: Date[] = []; // del más viejo al más nuevo
      for (let c = cycles - 1; c >= 0; c--) {
        const d = addDays(TODAY, dueOffset - repeat * (c + 1));
        const age = d.getTime() - birthMs;
        if (age < 45 * 86_400_000) continue; // antes de nacer / muy chico
        if (TODAY.getTime() - d.getTime() > 735 * 86_400_000) continue;
        dates.push(addDays(d, c === 0 ? 0 : jitter(4)));
      }
      const eventIds: string[] = [];
      for (const date of dates) {
        const ev = await db.event.create({
          data: {
            clinicId,
            petId: pet.id,
            eventTypeId: typeIds[key],
            date,
            staffUserId: pick(vets),
            batch: t.category === "VACCINE" ? pick(BATCHES) : null,
          },
        });
        eventIds.push(ev.id);
      }
      // recordatorios de ciclos anteriores: cumplidos por el evento siguiente
      for (let i = 0; i < eventIds.length - 1; i++) {
        await db.reminder.create({
          data: {
            clinicId,
            petId: pet.id,
            eventTypeId: typeIds[key],
            title: t.name,
            dueDate: addDays(dates[i], repeat),
            status: "DONE",
            sourceEventId: eventIds[i],
            resolvedByEventId: eventIds[i + 1],
          },
        });
      }
      // recordatorio vigente
      const dueDate = day(dueOffset);
      await db.reminder.create({
        data: {
          clinicId,
          petId: pet.id,
          eventTypeId: typeIds[key],
          title: t.name,
          dueDate,
          status: forced ?? "PENDING",
          sourceEventId: eventIds[eventIds.length - 1] ?? null,
          notifiedAt: forced === "NOTIFIED" ? addDays(TODAY, -1) : null,
        },
      });
    }

    // ── Eventos clínicos sin repetición
    if (spec.neutered && spec.ageMonths > 14 && ["DOG", "CAT", "RABBIT"].includes(spec.species)) {
      await db.event.create({
        data: {
          clinicId, petId: pet.id, eventTypeId: typeIds.CAS,
          date: addDays(birth, Math.round(300 + rand() * 200)),
          staffUserId: vet.id, notes: "Procedimiento sin complicaciones. Alta el mismo día.",
        },
      });
    }
    if (["DOG", "CAT"].includes(spec.species) && rand() > 0.55) {
      await db.event.create({
        data: { clinicId, petId: pet.id, eventTypeId: typeIds.BAN, date: day(-Math.round(10 + rand() * 90)), notes: "Baño y corte higiénico." },
      });
    }

    // ── Peso (últimos 24 meses) y algunas consultas con peso
    const gap = spec.ageMonths < 14 ? 40 : 120;
    let idx = 0;
    for (let off = -Math.round(gap * 0.4); off > -730; off -= gap + jitter(15)) {
      const date = day(off);
      const w = expectedWeight(spec, date);
      if (w == null) continue;
      if (idx % 2 === 0) {
        await db.event.create({
          data: {
            clinicId, petId: pet.id, eventTypeId: idx % 4 === 0 ? typeIds.CON : typeIds.CTL, date,
            staffUserId: pick(vets), notes: pick(CONSULT_NOTES), weightKg: w,
          },
        });
        await db.weightRecord.create({
          data: { petId: pet.id, weightKg: w, date, note: idx % 4 === 0 ? "Registrado en Consulta general" : "Registrado en Control" },
        });
      } else {
        await db.weightRecord.create({ data: { petId: pet.id, weightKg: w, date } });
      }
      idx++;
    }
  }

  // ── Recordatorio manual
  await db.reminder.create({
    data: {
      clinicId, petId: pets.get("Thor")!.id, title: "Control post-cirugía", dueDate: day(4), status: "PENDING",
      notes: "Revisar sutura y retirar puntos.",
    },
  });

  // ── Turnos (esta semana y la próxima)
  const weekday = (offset: number) => new Date(zonedInstant(offset, 12).getTime()).getUTCDay();
  const slot = (offset: number, h: number, m = 0) => {
    let o = offset;
    while (weekday(o) === 0) o++;
    return zonedInstant(o, h, m);
  };
  type St = "SCHEDULED" | "CONFIRMED" | "DONE" | "NO_SHOW" | "CANCELLED";
  const appts: [string, number, number, number, string, St, number?][] = [
    ["Luna", -2, 10, 0, "Control post-vacuna", "DONE"],
    ["Thor", -1, 11, 30, "Consulta por cojera", "DONE"],
    ["Canela", -1, 16, 0, "Control geriátrico", "NO_SHOW"],
    ["Max", 0, 9, 30, "Vacunación anual", "CONFIRMED"],
    ["Mora", 0, 10, 15, "Consulta general", "SCHEDULED"],
    ["Bruno", 0, 12, 0, "Desparasitación", "CONFIRMED", 15],
    ["Toby", 0, 16, 30, "Baño y corte", "SCHEDULED", 60],
    ["Pelusa", 0, 18, 0, "Control de peso y dieta", "SCHEDULED"],
    ["Rocco", 1, 9, 0, "Control de peso", "CONFIRMED"],
    ["Nala", 1, 11, 0, "Vacunación anual", "SCHEDULED"],
    ["Simba", 1, 17, 0, "Consulta por vómitos", "CONFIRMED"],
    ["Lola", 2, 10, 30, "Limpieza dental (preoperatorio)", "SCHEDULED"],
    ["Frida", 3, 15, 0, "Consulta de castración", "SCHEDULED"],
    ["Coco", 3, 17, 30, "Control", "CANCELLED"],
    ["Kiwi", 5, 10, 0, "Control general de ave", "SCHEDULED"],
    ["Zeus", 6, 11, 30, "Vacunación antirrábica", "SCHEDULED"],
    ["Olivia", 7, 9, 30, "Control anual", "SCHEDULED"],
    ["Copito", 8, 16, 0, "Consulta por dientes", "SCHEDULED"],
    ["Dante", 9, 12, 0, "Plan de vacunación", "SCHEDULED"],
  ];
  const apptRows = [];
  for (const [name, off, h, m, reason, status, dur] of appts) {
    apptRows.push(
      await db.appointment.create({
        data: {
          clinicId, petId: pets.get(name)!.id, startsAt: slot(off, h, m), durationMin: dur ?? 30, reason, status,
          staffUserId: pick(vets),
        },
      }),
    );
  }

  // ── Notificaciones (historial de avisos)
  const notified = await db.reminder.findMany({
    where: { clinicId, status: "NOTIFIED" },
    include: { pet: { include: { owners: { include: { owner: true }, orderBy: { isPrimary: "desc" } } } } },
  });
  for (const r of notified) {
    const o = r.pet.owners[0].owner;
    await db.notification.create({
      data: {
        clinicId, ownerId: o.id, reminderId: r.id, channel: "WHATSAPP", status: "SENT", sentAt: addDays(TODAY, -1),
        body: reminderMessage({
          ownerFirstName: o.firstName, clinicName: clinic.name, petName: r.pet.name, title: r.title,
          dueDate: r.dueDate, overdue: r.dueDate < TODAY,
        }),
      },
    });
  }
  const tomorrow = apptRows.filter((_, i) => appts[i][1] === 1);
  for (let i = 0; i < tomorrow.length; i++) {
    const a = tomorrow[i];
    const pet = PETS.find((p) => pets.get(p.name)!.id === a.petId)!;
    const o = owners[pet.owners[0]];
    await db.notification.create({
      data: {
        clinicId, ownerId: o.id, appointmentId: a.id, channel: "EMAIL", status: i === 2 ? "FAILED" : "SENT",
        sentAt: addDays(TODAY, 0),
        body: `Hola ${o.firstName}! Te recordamos el turno de ${pet.name} mañana en ${clinic.name}.`,
      },
    });
  }

  const nPayments = await seedPayments(clinicId, [admin.id, vet.id, reception.id], owners, pets);

  const [nOwners, nPets, nEvents, nRem] = await Promise.all([
    db.owner.count({ where: { clinicId } }),
    db.pet.count({ where: { clinicId } }),
    db.event.count({ where: { clinicId } }),
    db.reminder.count({ where: { clinicId } }),
  ]);
  await applyClinicalDemo(db, clinicId, { staffId: vet.id });
  const catalog = await applyCatalogDemo(db, clinicId, { adminId: admin.id, vetId: vet.id, receptionId: reception.id });

  const cash = await applyCashDemo(db, clinicId, { adminId: admin.id, receptionId: reception.id });
  const agenda = await applyAgendaDemo(db, clinicId, { adminId: admin.id, vetId: vet.id, receptionId: reception.id });
  const stays = await applyStayDemo(db, clinicId, { adminId: admin.id, vetId: vet.id, receptionId: reception.id });
  const stats = await applyStatsDemo(db, clinicId, { adminId: admin.id, vetId: vet.id, receptionId: reception.id });
  return (`Seed OK → ${clinic.name}: ${nOwners} dueños, ${nPets} mascotas, ${nEvents} eventos, ${nRem} recordatorios, ${appts.length} turnos, ${nPayments} cobros, ${catalog.products} productos y servicios, ${catalog.sales} ventas, ${cash.expenses} egresos, ${cash.debtSales} ventas a cuenta y ${cash.closures} cierres de caja, ${agenda.serviceTypes} tipos de servicio, ${agenda.appointments} turnos de hoy y ${agenda.tickets} pacientes en la sala, ${stays.kennels} jaulas y ${stays.stays} estadías de internación y guardería. Estadísticas: ${stats.localities} barrios, ${stats.owners} clientes sin actividad reciente, ${stats.events} atenciones, ${stats.sales} ventas y ${stats.appointments} turnos históricos.`);
}

// ───────────────────────── Cobros (últimos ~6 meses) ─────────────────────────
// PRNG propio: no altera los datos determinísticos del resto del seed.
let payState = 7_331_977;
function prand() {
  payState = (payState * 1664525 + 1013904223) % 4294967296;
  return payState / 4294967296;
}
const ppick = <T,>(arr: T[]) => arr[Math.floor(prand() * arr.length)];
function weighted<T extends string>(table: [T, number][]): T {
  const total = table.reduce((n, [, w]) => n + w, 0);
  let r = prand() * total;
  for (const [k, w] of table) if ((r -= w) < 0) return k;
  return table[table.length - 1][0];
}

type PayCat = "CONSULTATION" | "VACCINATION" | "SURGERY" | "HOSPITALIZATION" | "LAB" | "GROOMING" | "PETSHOP" | "MEDICATION" | "OTHER";
const PAY_CATS: [PayCat, number][] = [
  ["CONSULTATION", 28], ["VACCINATION", 18], ["PETSHOP", 22], ["MEDICATION", 8], ["GROOMING", 8],
  ["LAB", 6], ["SURGERY", 1.2], ["HOSPITALIZATION", 0.8], ["OTHER", 4],
];
// [mín, máx] en pesos (valores de hoy; se ajustan por inflación hacia atrás)
const PAY_RANGE: Record<PayCat, [number, number]> = {
  CONSULTATION: [25_000, 40_000], VACCINATION: [18_000, 35_000], SURGERY: [150_000, 600_000], HOSPITALIZATION: [90_000, 260_000],
  LAB: [20_000, 85_000], GROOMING: [14_000, 38_000], PETSHOP: [5_000, 60_000], MEDICATION: [8_000, 48_000], OTHER: [5_000, 30_000],
};
const PAY_DESC: Record<PayCat, string[]> = {
  CONSULTATION: ["Consulta general", "Consulta + control", "Consulta a domicilio", "Control post tratamiento", "Consulta de urgencia"],
  VACCINATION: ["Antirrábica", "Séxtuple", "Triple felina", "Quíntuple + antirrábica", "Refuerzo anual"],
  SURGERY: ["Castración", "Cirugía de tejidos blandos", "Limpieza dental con anestesia", "Extracción de tumor"],
  HOSPITALIZATION: ["Internación 24 hs", "Internación + suero", "Observación en clínica"],
  LAB: ["Hemograma completo", "Ecografía abdominal", "Radiografía", "Análisis de orina", "Perfil bioquímico"],
  GROOMING: ["Baño y corte", "Baño medicado", "Corte higiénico", "Baño + corte de uñas"],
  PETSHOP: ["Alimento balanceado 15 kg", "Alimento 3 kg", "Piedras sanitarias", "Correa y collar", "Juguete", "Snacks dentales", "Antipulgas en pipeta", "Cucha / transportadora", "Arena + alimento"],
  MEDICATION: ["Antibiótico", "Antiinflamatorio", "Gotas oftálmicas", "Suplemento articular", "Antiparasitario"],
  OTHER: ["Certificado de salud", "Pasaporte sanitario", "Microchip", "Servicio de traslado"],
};
const PAY_METHODS: [string, number][] = [["CASH", 30], ["TRANSFER", 20], ["DEBIT", 22], ["CREDIT", 12], ["MERCADOPAGO", 14], ["OTHER", 2]];

async function seedPayments(
  clinicId: string,
  staffIds: string[],
  owners: Owner[],
  pets: Map<string, { id: string; spec: PetSpec }>,
) {
  const petList = [...pets.values()];
  const rows: {
    clinicId: string; amountCents: number; category: string; method: string; description: string;
    paidAt: Date; ownerId: string | null; petId: string | null; createdById: string;
  }[] = [];
  const now = new Date();
  const DAYS = 370; // ~12 meses: así "Últimos 6 meses" tiene con qué compararse
  for (let off = -DAYS; off <= 0; off++) {
    const date = day(off);
    const dow = date.getUTCDay(); // 0 = domingo
    if (dow === 0) continue;
    const perDay = dow === 6 ? 3 + Math.floor(prand() * 5) : 4 + Math.floor(prand() * 9);
    // Inflación suave: los montos de hace un año eran ~25% menores; fines de semana de feriados saltean algún día.
    const factor = 1 - 0.25 * (-off / DAYS);
    if (prand() < 0.03) continue;
    for (let i = 0; i < perDay; i++) {
      const category = weighted(PAY_CATS);
      const [lo, hi] = PAY_RANGE[category];
      // Sesgo hacia lo barato (los montos altos son raros): u² achica el promedio.
      const u = prand();
      const amount = Math.round(((lo + (hi - lo) * u * u) * factor) / 500) * 500;
      const hour = 9 + Math.floor(prand() * 11); // 9–19
      const minute = Math.floor(prand() * 60);
      const paidAt = zonedInstant(off, hour, minute);
      if (paidAt > now) continue;
      let ownerId: string | null = null;
      let petId: string | null = null;
      const r = prand();
      const withPet = category === "PETSHOP" ? r < 0.3 : r < 0.9;
      const ownerOnly = category === "PETSHOP" && r >= 0.3 && r < 0.5;
      if (withPet) {
        const p = ppick(petList);
        petId = p.id;
        ownerId = owners[p.spec.owners[0]].id;
      } else if (ownerOnly) {
        ownerId = ppick(owners).id;
      }
      rows.push({
        clinicId, amountCents: amount * 100, category, method: weighted(PAY_METHODS), description: ppick(PAY_DESC[category]),
        paidAt, ownerId, petId, createdById: ppick(staffIds),
      });
    }
  }
  for (let i = 0; i < rows.length; i += 400) await db.payment.createMany({ data: rows.slice(i, i + 400) });
  return rows.length;
}

/**
 * Borra y vuelve a crear la clínica demo "san-roque" (fechas relativas a hoy). Idempotente.
 * La usa `npm run db:seed` y el reinicio diario de la demo (`/api/cron/demo-reset`).
 */
export async function seedDemo(client: PrismaClient): Promise<string> {
  db = client;
  // Estado reproducible en cada corrida (en un server "caliente" el módulo sobrevive entre llamadas).
  seedState = 20260312;
  payState = 7_331_977;
  TODAY = todayDate();
  return main();
}

// Ejecutado como script (tsx prisma/seed.ts)
if (process.argv[1] && /seed\.ts$/.test(process.argv[1])) {
  const client = new PrismaClient();
  seedDemo(client)
    .then((summary) => console.log(summary))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => client.$disconnect());
}
